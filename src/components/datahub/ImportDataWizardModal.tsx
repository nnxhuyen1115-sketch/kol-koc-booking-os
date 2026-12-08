import React, { useState, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  SlidersHorizontal,
  Check,
  Download,
  FileText,
  AlertCircle,
  Sparkles,
  Database,
  Layers,
  Link,
  Eye,
  Search,
  ExternalLink,
  Table as TableIcon
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  Creator,
  Company,
  ImportSession,
  ImportErrorItem,
  DataLineage,
  CreatorStatus,
  ShippingStatus,
  ImportType
} from '../../types';
import { creatorRepository, importRepository } from '../../services/storage';
import { currentUser } from '../../data/currentUser';
import {
  SYSTEM_FIELD_DEFINITIONS,
  CREATOR_DISCOVERY_FIELD_DEFINITIONS,
  BOOKING_OPERATIONS_FIELD_DEFINITIONS,
  SystemFieldDef,
  autoMapHeaders,
  detectImportTypeAndSource,
  parseGMV,
  parseDate,
  parseCreatorInfo,
  generateSampleExcelBuffer,
  generateSampleKalodataBuffer,
  parseGoogleSheetUrl,
  formatVNDShort
} from '../../utils/dataImportUtils';

export interface ImportDataWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeCompany: Company;
  initialSourceType?: 'file' | 'sheets';
  onImportComplete: (session: ImportSession) => void;
  onNavigateToCreators: () => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
}

interface ParsedSheetInfo {
  name: string;
  rowCount: number;
  colCount: number;
  previewRows: any[][];
}

interface ProcessedRow {
  rowNumber: number;
  raw: Record<string, any>;
  creatorId: string;
  creatorUrl: string;
  // Creator Discovery specific fields
  creatorName?: string;
  tiktokUrl?: string;
  kalodataUrl?: string;
  email?: string;
  followersRaw?: string;
  followersValue?: number;
  engagementRateRaw?: string;
  videoCount?: number;
  viewsRaw?: string;
  viewsValue?: number;
  salesVolumeRaw?: string;
  salesVolumeValue?: number;
  dataPeriod?: string;
  // Booking Operations specific fields
  creatorInfoRaw: string;
  phone?: string;
  name?: string;
  address?: string;
  owner?: string;
  gmvRaw: string;
  gmvValue: number;
  isGmvValid: boolean;
  quoteRaw: string;
  productName: string;
  productVariant: string;
  trackingCode: string;
  shippingDate: string | null;
  receivedDate: string | null;
  plannedPostDate: string | null;
  actualPostDate: string | null;
  publishedContentUrl: string;
  adsCode: string;
  leaderApproval: string;
  leaderNote: string;
  // Validation status
  status: 'valid_new' | 'valid_duplicate' | 'need_review' | 'error';
  errorField?: string;
  errorReason?: string;
}

export const ImportDataWizardModal: React.FC<ImportDataWizardModalProps> = ({
  isOpen,
  onClose,
  activeCompany,
  initialSourceType = 'file',
  onImportComplete,
  onNavigateToCreators,
  onShowToast
}) => {
  const fileInputId = useId();
  // Wizard state (Steps 1 - 6)
  const [step, setStep] = useState<number>(1);
  const [sourceType, setSourceType] = useState<'file' | 'sheets'>(initialSourceType);
  const [importType, setImportType] = useState<ImportType>('creator_discovery');
  const [detectedSourceInfo, setDetectedSourceInfo] = useState<{
    source: string;
    type: ImportType;
    isKalodata: boolean;
    confidence: number;
  } | null>(null);

  // File & Workbook state
  const [file, setFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetsList, setSheetsList] = useState<ParsedSheetInfo[]>([]);
  const [selectedSheetName, setSelectedSheetName] = useState<string>('');

  // Google Sheet state
  const [googleSheetUrl, setGoogleSheetUrl] = useState<string>('');
  const [isFetchingSheet, setIsFetchingSheet] = useState<boolean>(false);
  const [sheetFetchError, setSheetFetchError] = useState<string | null>(null);

  // Column Mapping state
  const [fileHeaders, setFileHeaders] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [sampleRowsForMapping, setSampleRowsForMapping] = useState<any[][]>([]);

  // Preview & Validation state
  const [processedRows, setProcessedRows] = useState<ProcessedRow[]>([]);
  const [existingCreatorIds, setExistingCreatorIds] = useState<Set<string>>(new Set());
  const [previewFilter, setPreviewFilter] = useState<'all' | 'valid_new' | 'valid_duplicate' | 'need_review' | 'error'>('all');
  const [errorReports, setErrorReports] = useState<ImportErrorItem[]>([]);

  // Import execution state
  const [duplicateAction, setDuplicateAction] = useState<'update' | 'skip' | 'create_new'>('update');
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importProgress, setImportProgress] = useState<number>(0);
  const [importStatusText, setImportStatusText] = useState<string>('');

  // Result state
  const [completedSession, setCompletedSession] = useState<ImportSession | null>(null);

  // Reset or initialize when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setSourceType(initialSourceType);
      setImportType(initialSourceType === 'sheets' ? 'booking_operations' : 'creator_discovery');
      setFile(null);
      setFileName('');
      setWorkbook(null);
      setSheetsList([]);
      setSelectedSheetName('');
      setGoogleSheetUrl('');
      setSheetFetchError(null);
      setProcessedRows([]);
      setErrorReports([]);
      setCompletedSession(null);

      // Load existing creator IDs from repository to compare duplicates
      creatorRepository.getAll().then((all) => {
        const ids = new Set<string>();
        for (const c of all) {
          if (c.username) ids.add(c.username.toLowerCase().replace(/^@/, ''));
          if (c.id) ids.add(c.id.toLowerCase().replace(/^@/, ''));
          if ((c as any).creatorId) ids.add(String((c as any).creatorId).toLowerCase().replace(/^@/, ''));
        }
        setExistingCreatorIds(ids);
      });
    }
  }, [isOpen, initialSourceType]);

  // Lock body scroll while modal is active
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  // -------------------------------------------------------------
  // STEP 1 HANDLERS: FILE PARSING & GOOGLE SHEET FETCH
  // -------------------------------------------------------------

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (!uploadedFile) return;
    processUploadedFile(uploadedFile);
  };

  const processUploadedFile = (uploadedFile: File) => {
    setFile(uploadedFile);
    setFileName(uploadedFile.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary', cellDates: true });
        setWorkbook(wb);

        // Parse list of sheets
        const parsedSheets: ParsedSheetInfo[] = wb.SheetNames.map((name) => {
          const ws = wb.Sheets[name];
          const json = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
          const rowCount = Math.max(0, json.length - 1);
          const colCount = json[0]?.length || 0;
          const previewRows = json.slice(1, 4);
          return { name, rowCount, colCount, previewRows };
        });

        setSheetsList(parsedSheets);
        if (parsedSheets.length > 0) {
          setSelectedSheetName(parsedSheets[0].name);

          // Auto detect source & import type from first sheet headers
          const ws0 = wb.Sheets[parsedSheets[0].name];
          const json0 = XLSX.utils.sheet_to_json(ws0, { header: 1 }) as any[][];
          const firstRowHeaders = (json0[0] || []).map((h: any) => String(h || '').trim());
          const detected = detectImportTypeAndSource(firstRowHeaders);
          // Product rule: uploaded Excel/CSV is always treated as Creator
          // Discovery input for Kalodata filtering, regardless of extra columns.
          setImportType('creator_discovery');
          setDetectedSourceInfo({
            source: detected.detectedSource,
            type: 'creator_discovery',
            isKalodata: detected.isKalodata,
            confidence: detected.confidence
          });
          if (detected.isKalodata) {
            onShowToast('Nhận diện: File Kalodata', 'Tự động kích hoạt luồng Creator Discovery (Danh sách ứng viên tiềm năng).', 'info');
          }
        }

        // Auto move to step 2 (Sheet Selector)
        setStep(2);
      } catch (err: any) {
        onShowToast('Lỗi đọc file', 'Không thể đọc nội dung file Excel/CSV. Vui lòng kiểm tra lại định dạng.', 'error');
      }
    };
    reader.readAsBinaryString(uploadedFile);
  };

  // Quick action: Download Kalodata sample file (Creator Discovery)
  const handleDownloadKalodataSampleFile = () => {
    const buffer = generateSampleKalodataBuffer();
    const blob = new Blob([buffer as any], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kalodata_creator_discovery_sample.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Đã tải file Kalodata mẫu', 'File Excel mẫu Kalodata 10 cột chuẩn đã được tải về máy.', 'success');
  };

  // Quick action: Use Kalodata sample directly
  const handleUseKalodataSampleDirectly = () => {
    const buffer = generateSampleKalodataBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    setWorkbook(wb);
    setFileName('kalodata_creator_discovery_sample.xlsx');
    setImportType('creator_discovery');
    setDetectedSourceInfo({
      source: 'Kalodata',
      type: 'creator_discovery',
      isKalodata: true,
      confidence: 100
    });

    const parsedSheets: ParsedSheetInfo[] = wb.SheetNames.map((name) => {
      const ws = wb.Sheets[name];
      const json = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
      const rowCount = Math.max(0, json.length - 1);
      const colCount = json[0]?.length || 0;
      const previewRows = json.slice(1, 4);
      return { name, rowCount, colCount, previewRows };
    });

    setSheetsList(parsedSheets);
    if (parsedSheets.length > 0) {
      setSelectedSheetName(parsedSheets[0].name);
    }
    setStep(2);
    onShowToast('Đã nạp file mẫu Kalodata', 'Nhận diện: Creator Discovery (Ứng viên tiềm năng).', 'success');
  };

  // Quick action: Download sample Excel file (Booking Operations)
  const handleDownloadSampleFile = () => {
    const buffer = generateSampleExcelBuffer();
    const blob = new Blob([buffer as any], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'booking_koc_sample_sakos.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Đã tải file mẫu', 'File Excel mẫu 2 sheet chuẩn 25 cột đã được tải về máy.', 'success');
  };

  // Quick action: Use sample file immediately in browser (Booking Operations)
  const handleUseSampleFileDirectly = () => {
    const buffer = generateSampleExcelBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    setWorkbook(wb);
    setFileName('booking_koc_sample_sakos.xlsx');
    setImportType('booking_operations');
    setDetectedSourceInfo({
      source: 'Excel / CSV',
      type: 'booking_operations',
      isKalodata: false,
      confidence: 100
    });

    const parsedSheets: ParsedSheetInfo[] = wb.SheetNames.map((name) => {
      const ws = wb.Sheets[name];
      const json = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
      const rowCount = Math.max(0, json.length - 1);
      const colCount = json[0]?.length || 0;
      const previewRows = json.slice(1, 4);
      return { name, rowCount, colCount, previewRows };
    });

    setSheetsList(parsedSheets);
    if (parsedSheets.length > 0) {
      setSelectedSheetName(parsedSheets[0].name);
    }
    setStep(2);
    onShowToast('Đã nạp file mẫu Booking', 'Sẵn sàng chọn Sheet và kiểm tra cấu trúc cột.', 'success');
  };

  // Google Sheet fetch handler (Server API with client fallback)
  const handleFetchGoogleSheet = async () => {
    setSheetFetchError(null);
    const parsedUrl = parseGoogleSheetUrl(googleSheetUrl);
    if (!parsedUrl.isValid || !parsedUrl.sheetId) {
      setSheetFetchError(parsedUrl.error || 'Đường dẫn Google Sheet không hợp lệ');
      return;
    }

    setIsFetchingSheet(true);
    try {
      // 1. Try server-side endpoint first
      let csvData: string | null = null;
      let sheetId = parsedUrl.sheetId;
      let gid = parsedUrl.gid || '0';

      try {
        const resp = await fetch('/api/fetch-google-sheet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: googleSheetUrl, gid })
        });
        const contentType = resp.headers.get('content-type') || '';
        const resJson = contentType.includes('application/json') ? await resp.json() : {};
        if (resp.ok && resJson.csv) {
          csvData = resJson.csv;
        } else if (resJson.error === 'private_sheet') {
          setSheetFetchError('Google Sheet riêng tư sẽ được hỗ trợ sau khi kết nối tài khoản Google. Vui lòng kiểm tra quyền chia sẻ (Anyone with the link can view) hoặc tải file về máy để Import Excel.');
          setIsFetchingSheet(false);
          return;
        }
      } catch (err) {
        // Fallback to client-side direct fetch
      }

      // 2. Client-side fallback to Google Visualization API
      if (!csvData) {
        const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}`;
        const res = await fetch(gvizUrl);
        if (!res.ok) {
          throw new Error('Không thể truy cập Google Sheet.');
        }
        const text = await res.text();
        if (text.includes('ServiceLogin') || text.trim().startsWith('<!DOCTYPE html>')) {
          setSheetFetchError('Google Sheet riêng tư sẽ được hỗ trợ sau khi kết nối tài khoản Google. Vui lòng mở quyền "Bất kỳ ai có đường liên kết đều có thể xem".');
          setIsFetchingSheet(false);
          return;
        }
        csvData = text;
      }

      // Parse CSV with XLSX
      const wb = XLSX.read(csvData, { type: 'string' });
      setWorkbook(wb);
      setFileName(`GoogleSheet_${sheetId.substring(0, 8)}`);

      const parsedSheets: ParsedSheetInfo[] = wb.SheetNames.map((name) => {
        const ws = wb.Sheets[name];
        const json = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        const rowCount = Math.max(0, json.length - 1);
        const colCount = json[0]?.length || 0;
        const previewRows = json.slice(1, 4);
        return { name: name || 'Sheet1', rowCount, colCount, previewRows };
      });

      if (parsedSheets.length === 0) {
        throw new Error('Google Sheet không có dữ liệu để import.');
      }
      setSheetsList(parsedSheets);
      setSelectedSheetName(parsedSheets[0].name);
      setStep(2);
      onShowToast('Đã đọc dữ liệu Google Sheet', `Tìm thấy ${parsedSheets[0].rowCount} dòng từ Google Sheet công khai.`, 'success');
    } catch (error: any) {
      setSheetFetchError(error?.message === 'Google Sheet không có dữ liệu để import.'
        ? error.message
        : 'Chưa đọc được Sheet. Hãy kiểm tra link thuộc docs.google.com và bật quyền “Bất kỳ ai có đường liên kết đều có thể xem”, hoặc tải file Excel để import.');
    } finally {
      setIsFetchingSheet(false);
    }
  };

  // Quick sample Google Sheet URL
  const handleUseSampleGoogleSheet = () => {
    setGoogleSheetUrl('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZj2c9GU7y6W9-h4QpL2K_90/edit#gid=0');
  };

  // -------------------------------------------------------------
  // STEP 2 HANDLERS: SELECT SHEET
  // -------------------------------------------------------------

  const handleSelectSheetAndProceed = () => {
    if (!workbook || !selectedSheetName) return;
    const ws = workbook.Sheets[selectedSheetName];
    if (!ws) return;

    const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
    if (!data || data.length === 0) {
      onShowToast('Sheet trống', 'Sheet được chọn không có dữ liệu hàng nào.', 'warning');
      return;
    }

    // Row 0 is headers
    const rawHeaders: string[] = (data[0] || []).map((h: any) => String(h || '').trim());
    const validHeaders = rawHeaders.filter((h) => h.length > 0);
    setFileHeaders(validHeaders);

    // Auto-detect type & source if not explicitly chosen
    const detected = detectImportTypeAndSource(validHeaders);
    let effectiveType = importType;
    if (detected.isKalodata) {
      effectiveType = 'creator_discovery';
      setImportType('creator_discovery');
    }
    setDetectedSourceInfo({
      source: detected.detectedSource,
      type: detected.detectedType,
      isKalodata: detected.isKalodata,
      confidence: detected.confidence
    });

    // Auto-map headers
    const initialMapping = autoMapHeaders(validHeaders, effectiveType);
    setColumnMapping(initialMapping);

    // Extract 3 sample rows for mapping preview
    setSampleRowsForMapping(data.slice(1, 4));

    setStep(3);
  };

  // -------------------------------------------------------------
  // STEP 3 HANDLERS: COLUMN MAPPING
  // -------------------------------------------------------------

  const handleMappingChange = (header: string, systemKey: string) => {
    setColumnMapping((prev) => ({
      ...prev,
      [header]: systemKey
    }));
  };

  const handleValidateAndProceedToPreview = () => {
    if (!workbook || !selectedSheetName) return;
    const ws = workbook.Sheets[selectedSheetName];
    const rawData = XLSX.utils.sheet_to_json(ws) as Record<string, any>[];

    const mappedSystemKeys = Object.values(columnMapping);
    const hasId = mappedSystemKeys.includes('creatorId');
    const hasUrl = mappedSystemKeys.includes('creatorUrl') || mappedSystemKeys.includes('tiktokUrl');

    if (!hasId && !hasUrl) {
      onShowToast(
        'Thiếu trường bắt buộc',
        importType === 'creator_discovery'
          ? 'Vui lòng map cột "Tài khoản NST" hoặc "Link TikTok" để hệ thống nhận diện Creator.'
          : 'Vui lòng map ít nhất cột "ID nhà sáng tạo" hoặc "Link Creator" để hệ thống nhận diện KOC.',
        'error'
      );
      return;
    }

    // Process all rows. Seed with stored IDs so duplicates are detected both
    // against IndexedDB and inside the Sheet/file being imported.
    const processed: ProcessedRow[] = [];
    const errors: ImportErrorItem[] = [];
    const seenCreatorKeys = new Set(existingCreatorIds);

    rawData.forEach((row, index) => {
      const rowNum = index + 2; // +1 for 0-index, +1 for header row

      // Helper to get mapped value
      const getVal = (sysKey: string): any => {
        for (const [hdr, mapped] of Object.entries(columnMapping)) {
          if (mapped === sysKey) {
            return row[hdr];
          }
        }
        return undefined;
      };

      if (importType === 'creator_discovery') {
        // ============================================
        // CREATOR DISCOVERY ROW PARSING (Kalodata / Excel)
        // ============================================
        const rawId = getVal('creatorId');
        const rawName = getVal('creatorName');
        const rawTiktok = getVal('tiktokUrl') || getVal('creatorUrl');
        const rawKalodata = getVal('kalodataUrl');
        const rawEmail = getVal('email');
        const rawFollowers = getVal('followers');
        const rawGmv = getVal('gmv') || getVal('gmv30d');
        const rawSalesVolume = getVal('salesVolume');
        const rawEngagement = getVal('engagementRate');
        const rawVideos = getVal('videoCount');
        const rawViews = getVal('views');
        const rawPeriod = getVal('dataPeriod');

        // Resolve cleanId: Prioritize 'Tài khoản NST' or non-numeric creatorId
        let cleanId = '';
        // 1. Direct check for Kalodata header "Tài khoản NST"
        const nstVal = row['Tài khoản NST'] !== undefined ? String(row['Tài khoản NST']).trim() : '';
        if (nstVal && !/^\d+$/.test(nstVal)) {
          cleanId = nstVal;
        } else if (rawId && typeof rawId === 'string' && !/^\d+$/.test(rawId.trim())) {
          cleanId = rawId.trim();
        } else if (rawTiktok) {
          const match = String(rawTiktok).match(/@([a-zA-Z0-9_\.]+)/);
          if (match) cleanId = `@${match[1]}`;
          else if (!/^\d+$/.test(String(rawTiktok).trim())) cleanId = String(rawTiktok).trim();
        } else if (rawKalodata) {
          const match = String(rawKalodata).match(/\/creator\/([a-zA-Z0-9_\.]+)/);
          if (match) cleanId = `@${match[1]}`;
        } else if (rawName && typeof rawName === 'string' && !/^\d+$/.test(rawName.trim())) {
          cleanId = `@${rawName.toLowerCase().replace(/[\s\W]+/g, '')}`;
        }

        // Strict validation: NEVER allow pure numeric ID (e.g. 11, 18, 20)
        if (/^\d+$/.test(cleanId.replace(/^@/, ''))) {
          cleanId = '';
        }

        if (cleanId && !cleanId.startsWith('@')) {
          cleanId = `@${cleanId}`;
        }

        if (!cleanId) {
          errors.push({
            row: rowNum,
            field: 'creatorId',
            value: '(Trống)',
            reason: 'Thiếu Tài khoản NST và không tìm thấy link profile hợp lệ'
          });
        }

        // Parse Followers
        let followersNum = 0;
        const followersStr = rawFollowers ? String(rawFollowers).trim() : (row['Lượng theo dõi'] ? String(row['Lượng theo dõi']).trim() : '');
        if (followersStr) {
          const lower = followersStr.toLowerCase();
          if (lower.includes('k')) followersNum = Math.round(parseFloat(lower.replace(/[^0-9,\.]/g, '').replace(',', '.')) * 1000);
          else if (lower.includes('m') || lower.includes('tr')) followersNum = Math.round(parseFloat(lower.replace(/[^0-9,\.]/g, '').replace(',', '.')) * 1000000);
          else followersNum = Math.round(parseFloat(lower.replace(/[^0-9]/g, '')) || 0);
        }

        // Parse GMV
        const gmvParsed = parseGMV(rawGmv || row['Doanh số(₫)'] || row['Doanh số']);
        if (rawGmv && !gmvParsed.isValid) {
          errors.push({
            row: rowNum,
            field: 'gmv',
            value: String(rawGmv),
            reason: 'Định dạng GMV không thể quy đổi tự động'
          });
        }

        // Parse Views
        let viewsNum = 0;
        const viewsStr = rawViews ? String(rawViews).trim() : (row['Lượt xem'] ? String(row['Lượt xem']).trim() : '');
        if (viewsStr) {
          const lower = viewsStr.toLowerCase();
          if (lower.includes('m') || lower.includes('tr')) viewsNum = Math.round(parseFloat(lower.replace(/[^0-9,\.]/g, '').replace(',', '.')) * 1000000);
          else if (lower.includes('k')) viewsNum = Math.round(parseFloat(lower.replace(/[^0-9,\.]/g, '').replace(',', '.')) * 1000);
          else viewsNum = Math.round(parseFloat(lower.replace(/[^0-9]/g, '')) || 0);
        }

        // Parse Video Count
        const videoCountNum = rawVideos !== undefined && rawVideos !== null
          ? (parseInt(String(rawVideos).replace(/[^0-9]/g, ''), 10) || 0)
          : (row['Lượt videos'] ? parseInt(String(row['Lượt videos']).replace(/[^0-9]/g, ''), 10) || 0 : undefined);

        // Parse Data Period
        const periodStr = rawPeriod
          ? String(rawPeriod).trim()
          : (row['Phạm vi thời gian'] ? String(row['Phạm vi thời gian']).trim() : '26/07/2026 – 24/08/2026');

        // Creator Name
        const creatorName = rawName
          ? String(rawName).trim()
          : (row['Tên nhà sáng tạo'] ? String(row['Tên nhà sáng tạo']).trim() : cleanId.replace(/^@/, ''));

        // Duplicate Check
        const normalizedKey = cleanId.toLowerCase().replace(/^@/, '');
        const isDuplicate = cleanId ? seenCreatorKeys.has(normalizedKey) : false;
        if (cleanId) seenCreatorKeys.add(normalizedKey);
        const salesVolumeValue = rawSalesVolume === null || rawSalesVolume === undefined || String(rawSalesVolume).trim() === ''
          ? undefined
          : Math.max(0, Number(String(rawSalesVolume).replace(/[^0-9.-]/g, '')) || 0);

        let rowStatus: 'valid_new' | 'valid_duplicate' | 'need_review' | 'error' = 'valid_new';
        if (!cleanId) {
          rowStatus = 'error';
        } else if (!gmvParsed.isValid) {
          rowStatus = 'need_review';
        } else if (isDuplicate) {
          rowStatus = 'valid_duplicate';
        } else {
          rowStatus = 'valid_new';
        }

        processed.push({
          rowNumber: rowNum,
          raw: row,
          creatorId: cleanId,
          creatorUrl: rawTiktok ? String(rawTiktok) : `https://tiktok.com/${cleanId}`,
          creatorName,
          tiktokUrl: rawTiktok ? String(rawTiktok) : `https://tiktok.com/${cleanId}`,
          kalodataUrl: rawKalodata ? String(rawKalodata) : (row['Link chi tiết trên Kalodata'] ? String(row['Link chi tiết trên Kalodata']) : undefined),
          email: rawEmail ? String(rawEmail).trim() : undefined,
          followersRaw: followersStr || (followersNum > 0 ? `${followersNum}` : '—'),
          followersValue: followersNum,
          engagementRateRaw: rawEngagement ? String(rawEngagement).trim() : (row['Tỷ lệ tương tác'] ? String(row['Tỷ lệ tương tác']).trim() : '—'),
          videoCount: videoCountNum,
          viewsRaw: viewsStr || (viewsNum > 0 ? `${viewsNum}` : '—'),
          viewsValue: viewsNum,
          salesVolumeRaw: rawSalesVolume === null || rawSalesVolume === undefined ? '' : String(rawSalesVolume).trim(),
          salesVolumeValue,
          dataPeriod: periodStr,
          creatorInfoRaw: '',
          owner: currentUser.name,
          gmvRaw: gmvParsed.raw || formatVNDShort(gmvParsed.value),
          gmvValue: gmvParsed.value,
          isGmvValid: gmvParsed.isValid,
          quoteRaw: '',
          productName: '',
          productVariant: '',
          trackingCode: '',
          shippingDate: null,
          receivedDate: null,
          plannedPostDate: null,
          actualPostDate: null,
          publishedContentUrl: '',
          adsCode: '',
          leaderApproval: 'Ứng viên mới',
          leaderNote: 'Nhập từ sàn Kalodata Discovery',
          status: rowStatus,
          errorField: !cleanId ? 'creatorId' : (!gmvParsed.isValid ? 'gmv' : undefined),
          errorReason: !cleanId ? 'Thiếu Tài khoản NST' : (!gmvParsed.isValid ? 'GMV cần kiểm tra lại' : undefined)
        });
      } else {
        // ============================================
        // BOOKING OPERATIONS ROW PARSING
        // ============================================
        const rawId = getVal('creatorId');
        const rawUrl = getVal('creatorUrl');
        const rawInfo = getVal('creatorInfo');
        const rawGmv = getVal('gmv30d');
        const rawQuote = getVal('quote');
        const rawProduct = getVal('productName');
        const rawVariant = getVal('productVariant');
        const rawTracking = getVal('trackingCode');
        const rawShipDate = getVal('shippingDate');
        const rawRecDate = getVal('receivedDate');
        const rawPlanDate = getVal('plannedPostDate');
        const rawActualDate = getVal('actualPostDate');
        const rawAirUrl = getVal('publishedContentUrl');
        const rawAdsCode = getVal('adsCode');
        const rawApproval = getVal('leaderApproval') || getVal('leaderConfirmation');
        const rawNote = getVal('leaderNote');
        const rawOwner = getVal('owner');

        let cleanId = '';
        if (rawId && typeof rawId === 'string' && !/^\d+$/.test(rawId.trim())) {
          cleanId = rawId.trim();
        } else if (rawUrl) {
          const match = String(rawUrl).match(/@([a-zA-Z0-9_\.]+)/);
          if (match) cleanId = `@${match[1]}`;
          else cleanId = String(rawUrl).trim();
        } else if (rawId) {
          cleanId = String(rawId).trim();
        }

        if (cleanId && !cleanId.startsWith('@')) {
          cleanId = `@${cleanId}`;
        }

        if (!cleanId) {
          errors.push({
            row: rowNum,
            field: 'creatorId',
            value: '(Trống)',
            reason: 'Thiếu ID nhà sáng tạo và không tìm thấy link profile hợp lệ'
          });
        }

        const parsedInfo = parseCreatorInfo(rawInfo);
        const gmvParsed = parseGMV(rawGmv);
        if (rawGmv && !gmvParsed.isValid) {
          errors.push({
            row: rowNum,
            field: 'gmv30d',
            value: String(rawGmv),
            reason: 'Định dạng GMV không thể quy đổi tự động (Đánh dấu cần xem lại)'
          });
        }

        const normalizedKey = cleanId.toLowerCase().replace(/^@/, '');
        const isDuplicate = cleanId ? seenCreatorKeys.has(normalizedKey) : false;
        if (cleanId) seenCreatorKeys.add(normalizedKey);

        let rowStatus: 'valid_new' | 'valid_duplicate' | 'need_review' | 'error' = 'valid_new';
        if (!cleanId) {
          rowStatus = 'error';
        } else if (!gmvParsed.isValid) {
          rowStatus = 'need_review';
        } else if (isDuplicate) {
          rowStatus = 'valid_duplicate';
        } else {
          rowStatus = 'valid_new';
        }

        processed.push({
          rowNumber: rowNum,
          raw: row,
          creatorId: cleanId,
          creatorUrl: rawUrl ? String(rawUrl) : `https://tiktok.com/${cleanId}`,
          creatorName: parsedInfo.name || cleanId.replace('@', ''),
          creatorInfoRaw: parsedInfo.raw,
          phone: parsedInfo.phone,
          name: parsedInfo.name,
          address: parsedInfo.address,
          owner: rawOwner ? String(rawOwner) : currentUser.name,
          gmvRaw: gmvParsed.raw,
          gmvValue: gmvParsed.value,
          isGmvValid: gmvParsed.isValid,
          quoteRaw: rawQuote ? String(rawQuote) : '',
          productName: rawProduct ? String(rawProduct) : 'STARGO GARDIS',
          productVariant: rawVariant ? String(rawVariant) : '',
          trackingCode: rawTracking ? String(rawTracking) : '',
          shippingDate: parseDate(rawShipDate),
          receivedDate: parseDate(rawRecDate),
          plannedPostDate: parseDate(rawPlanDate),
          actualPostDate: parseDate(rawActualDate),
          publishedContentUrl: rawAirUrl ? String(rawAirUrl) : '',
          adsCode: rawAdsCode ? String(rawAdsCode) : '',
          leaderApproval: rawApproval ? String(rawApproval) : 'Chờ duyệt',
          leaderNote: rawNote ? String(rawNote) : '',
          status: rowStatus,
          errorField: !cleanId ? 'creatorId' : (!gmvParsed.isValid ? 'gmv30d' : undefined),
          errorReason: !cleanId ? 'Thiếu ID nhà sáng tạo' : (!gmvParsed.isValid ? 'GMV cần kiểm tra lại' : undefined)
        });
      }
    });

    setProcessedRows(processed);
    setErrorReports(errors);
    setStep(4);
  };

  // -------------------------------------------------------------
  // STEP 4: FILTERING & ERROR EXPORT
  // -------------------------------------------------------------

  const validRowsCount = processedRows.filter((r) => r.status === 'valid_new' || r.status === 'valid_duplicate').length;
  const newCount = processedRows.filter((r) => r.status === 'valid_new').length;
  const duplicateCount = processedRows.filter((r) => r.status === 'valid_duplicate').length;
  const zeroOrderCount = processedRows.filter((r) => r.salesVolumeValue === 0).length;
  const needReviewCount = processedRows.filter((r) => r.status === 'need_review').length;
  const errorCount = processedRows.filter((r) => r.status === 'error').length;

  const filteredPreviewRows = processedRows.filter((r) => {
    if (previewFilter === 'all') return true;
    return r.status === previewFilter;
  });

  const handleDownloadErrorCsv = () => {
    if (errorReports.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(errorReports);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `error_report_${fileName || 'import'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onShowToast('Đã tải báo cáo lỗi', 'File CSV ghi rõ dòng và lý do lỗi đã được tải về.', 'info');
  };

  // -------------------------------------------------------------
  // STEP 5: REAL IMPORT INTO INDEXEDDB
  // -------------------------------------------------------------

  const handleExecuteImport = async () => {
    setStep(5);
    setIsImporting(true);
    setImportProgress(10);
    setImportStatusText('Đang khởi tạo kết nối IndexedDB...');

    try {
      await new Promise((r) => setTimeout(r, 200));
      setImportProgress(25);
      setImportStatusText('Đang lọc các dòng hợp lệ theo cấu hình trùng lặp...');

      const now = new Date();
      const importedAtStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(
        2,
        '0'
      )}/${now.getFullYear()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      // Rows to import
      const rowsToProcess = processedRows.filter((r) => r.status !== 'error');
      let created = 0;
      let updated = 0;
      let skipped = 0;

      const creatorsToSave: Creator[] = [];

      for (let i = 0; i < rowsToProcess.length; i++) {
        const row = rowsToProcess[i];
        const isDup = row.status === 'valid_duplicate';

        if (isDup && duplicateAction === 'skip') {
          skipped++;
          continue;
        }

        const normId = row.creatorId.replace(/^@/, '');
        const id = isDup && duplicateAction === 'update'
          ? `creator-${normId}`
          : `creator-${normId}-${Date.now()}-${i}`;

        // Find existing creator if updating
        let existing: Creator | undefined = undefined;
        if (isDup && duplicateAction === 'update') {
          existing = await creatorRepository.findByIdentifier(row.creatorId);
          if (!existing) {
            existing = creatorsToSave.find((candidate) =>
              candidate.username.toLowerCase().replace(/^@/, '') === normId.toLowerCase()
            );
          }
        }

        let creatorObj: Creator;

        if (importType === 'creator_discovery') {
          // ==========================================
          // CANDIDATE POOL CREATOR (Kalodata Discovery)
          // ==========================================
          const creatorLineage: DataLineage = {
            source: 'Kalodata',
            sourceFile: fileName,
            sourceSheet: selectedSheetName,
            sourceRow: row.rowNumber,
            importedAt: importedAtStr,
            updatedAt: importedAtStr,
            lastSynced: importedAtStr,
            lastUpdatedBy: currentUser.name
          };

          creatorObj = {
            id: existing ? existing.id : id,
            username: row.creatorId.startsWith('@') ? row.creatorId : `@${row.creatorId}`,
            fullName: row.creatorName || (existing ? existing.fullName : `${row.creatorId.replace('@', '')}`),
            avatar: existing?.avatar || `https://images.unsplash.com/photo-${1534528741775 + (i % 20)}?w=150&auto=format&fit=crop&q=80`,
            bio: existing?.bio || `KOC sáng tạo nội dung Lifestyle & Travel (Sàn dữ liệu Kalodata)`,
            niche: existing?.niche || 'Travel & Lifestyle',
            category: 'Travel & Lifestyle',
            location: existing?.location || 'TP. Hồ Chí Minh',
            tags: existing?.tags || ['Kalodata', 'Candidate', 'KOC'],
            platforms: ['TikTok'],
            metrics: {
              followers: row.followersRaw && row.followersRaw !== '—' ? (row.followersValue ?? 0) : (existing?.metrics.followers ?? 0),
              followersDisplay: row.followersRaw && row.followersRaw !== '—' ? row.followersRaw : (existing?.metrics.followersDisplay ?? '0'),
              gmv30D: row.gmvRaw ? row.gmvValue : (existing?.metrics.gmv30D ?? 0),
              gmv30DDisplay: row.gmvRaw ? (row.gmvRaw || formatVNDShort(row.gmvValue)) : (existing?.metrics.gmv30DDisplay ?? '0 ₫'),
              engagementRate: row.engagementRateRaw && row.engagementRateRaw !== '—'
                ? (parseFloat(String(row.engagementRateRaw).replace('%', '')) || 0)
                : (existing?.metrics.engagementRate ?? 0),
              avgViews: row.viewsRaw && row.viewsRaw !== '—' ? (row.viewsValue ?? 0) : (existing?.metrics.avgViews ?? 0),
              avgViewsDisplay: row.viewsRaw && row.viewsRaw !== '—' ? row.viewsRaw : (existing?.metrics.avgViewsDisplay ?? '0'),
              postsCount: row.videoCount !== undefined ? row.videoCount : (existing?.metrics.postsCount ?? 0)
            },
            contact: {
              tiktok: row.tiktokUrl || row.creatorUrl || `https://tiktok.com/${row.creatorId}`,
              email: row.email || existing?.contact.email,
              hasFullContact: Boolean(row.email || existing?.contact.email)
            },
            status: 'imported', // Initial status in Candidate Pool
            companyId: activeCompany.id,
            priority: row.gmvValue > 200000000 ? 'High' : 'Medium',
            aiAnalysis: existing?.aiAnalysis || {
              productFitScore: 88,
              brandFitScore: 86,
              overallScore: 87,
              riskLevel: 'Thấp',
              summary: `Ứng viên tiềm năng từ Kalodata với GMV ${row.gmvRaw || formatVNDShort(row.gmvValue)}.`,
              strengths: ['Dữ liệu GMV thực chứng từ Kalodata', 'Tương tác tự nhiên tốt'],
              cautions: ['Chưa tiến hành booking / Cần thẩm định thêm'],
              suggestedAngles: 'Khai thác trải nghiệm thực tế',
              collaborationProposal: 'Tặng mẫu trải nghiệm + Trao đổi mức cast',
              bestOutreachTime: '10:00 - 11:30 sáng'
            },
            recentVideos: existing?.recentVideos || [],
            dataPeriod: row.dataPeriod || '26/07/2026 – 24/08/2026',
            kalodataUrl: row.kalodataUrl,
            videoCount: row.videoCount,
            viewsCount: row.viewsValue,
            kalodataMetrics: {
              ...existing?.kalodataMetrics,
              followers: row.followersRaw && row.followersRaw !== '—' ? (row.followersValue ?? 0) : existing?.kalodataMetrics?.followers,
              revenue30d: row.gmvRaw ? row.gmvValue : existing?.kalodataMetrics?.revenue30d,
              engagement: row.engagementRateRaw && row.engagementRateRaw !== '—'
                ? (parseFloat(String(row.engagementRateRaw).replace('%', '')) || 0)
                : existing?.kalodataMetrics?.engagement,
              salesVolume30d: row.salesVolumeValue !== undefined ? row.salesVolumeValue : existing?.kalodataMetrics?.salesVolume30d,
              videoViews30d: row.viewsRaw && row.viewsRaw !== '—' ? (row.viewsValue ?? 0) : existing?.kalodataMetrics?.videoViews30d,
              videos30d: row.videoCount !== undefined ? row.videoCount : existing?.kalodataMetrics?.videos30d
            },
            sourceType: 'kalodata',
            importType: 'creator_discovery',
            candidatePool: true,
            // KHÔNG tạo mock shipping, air date, booking, campaign!
            dataLineage: creatorLineage
          };
        } else {
          // ==========================================
          // BOOKING OPERATIONS CREATOR
          // ==========================================
          const creatorLineage: DataLineage = {
            source: sourceType === 'sheets' ? 'Google Sheet' : 'Excel / CSV',
            sourceFile: fileName,
            sourceSheet: selectedSheetName,
            sourceRow: row.rowNumber,
            importedAt: importedAtStr,
            updatedAt: importedAtStr,
            lastSynced: importedAtStr,
            lastUpdatedBy: currentUser.name
          };

          let calculatedStatus: CreatorStatus = 'qualified';
          if (row.publishedContentUrl || row.actualPostDate) {
            calculatedStatus = 'posted';
          } else if (row.plannedPostDate) {
            calculatedStatus = 'waiting_air';
          } else if (row.trackingCode) {
            calculatedStatus = 'shipping_updated';
          }

          const shippingStatus: ShippingStatus = row.trackingCode ? 'Đã có mã vận đơn' : 'Chưa có mã vận đơn';

          creatorObj = {
            id: existing ? existing.id : id,
            username: row.creatorId.startsWith('@') ? row.creatorId : `@${row.creatorId}`,
            fullName: row.name || (existing ? existing.fullName : `${row.creatorId.replace('@', '')}`),
            avatar: existing?.avatar || `https://images.unsplash.com/photo-${1534528741775 + (i % 20)}?w=150&auto=format&fit=crop&q=80`,
            bio: existing?.bio || `KOC sáng tạo nội dung Lifestyle & Travel review sản phẩm ${activeCompany.name}`,
            niche: existing?.niche || 'Travel & Lifestyle',
            category: 'Travel & Lifestyle',
            location: row.address || existing?.location || 'TP. Hồ Chí Minh',
            tags: existing?.tags || ['Reviewer', 'Travel', 'KOC'],
            platforms: ['TikTok'],
            metrics: {
              followers: existing?.metrics.followers ?? 0,
              followersDisplay: existing?.metrics.followersDisplay ?? '0',
              gmv30D: row.gmvRaw ? row.gmvValue : (existing?.metrics.gmv30D ?? 0),
              gmv30DDisplay: row.gmvRaw ? (row.gmvRaw || formatVNDShort(row.gmvValue)) : (existing?.metrics.gmv30DDisplay ?? '0 ₫'),
              engagementRate: existing?.metrics.engagementRate || 4.2,
              avgViews: existing?.metrics.avgViews || 45000,
              avgViewsDisplay: existing?.metrics.avgViewsDisplay || '45K',
              postsCount: existing?.metrics.postsCount || 128
            },
            contact: {
              tiktok: row.creatorUrl,
              phone: row.phone || existing?.contact.phone,
              zalo: row.phone || existing?.contact.zalo,
              email: `${normId}@creator.vn`,
              hasFullContact: Boolean(row.phone || existing?.contact.phone)
            },
            status: calculatedStatus,
            companyId: activeCompany.id,
            priority: row.gmvValue > 200000000 ? 'High' : 'Medium',
            aiAnalysis: existing?.aiAnalysis || {
              productFitScore: 90,
              brandFitScore: 88,
              overallScore: 89,
              riskLevel: 'Thấp',
              summary: `Creator có tệp người xem rất phù hợp với sản phẩm ${row.productName}.`,
              strengths: ['Tương tác ổn định', 'Tỷ lệ chuyển đổi đơn cao', 'Hình ảnh sắc nét'],
              cautions: ['Cần chốt lịch Air sớm'],
              suggestedAngles: 'Khai thác độ bền, tính năng mở rộng ngăn và khóa TSA tiêu chuẩn quốc tế',
              collaborationProposal: 'Tặng sản phẩm mẫu + Thù lao cast bài review',
              bestOutreachTime: '10:00 - 11:30 sáng'
            },
            recentVideos: existing?.recentVideos || [],
            shippingInfo: {
              carrier: 'GHTK',
              trackingCode: row.trackingCode,
              shippingStatus: shippingStatus,
              updatedDate: row.shippingDate || '24/09/2026',
              receivedDate: row.receivedDate || undefined
            },
            contentTracking: {
              plannedPostDate: row.plannedPostDate || undefined,
              actualPostDate: row.actualPostDate || undefined,
              publishedContentUrl: row.publishedContentUrl || undefined,
              adsCode: row.adsCode || undefined,
              contentStatus: row.publishedContentUrl ? 'Đã air' : (row.plannedPostDate ? 'Chờ Air' : 'Chờ video')
            },
            optionalPerformance: {
              gmv: row.gmvValue,
              gmvDisplay: row.gmvRaw,
              codeAds: row.adsCode,
              videoLink: row.publishedContentUrl,
              leaderNote: row.leaderNote
            },
            dataLineage: creatorLineage
          };

          (creatorObj as any).creatorInfoRaw = row.creatorInfoRaw;
          (creatorObj as any).creatorId = row.creatorId;
          (creatorObj as any).owner = row.owner;
          (creatorObj as any).quoteRaw = row.quoteRaw;
          (creatorObj as any).productName = row.productName;
          (creatorObj as any).productVariant = row.productVariant;
        }

        const priorIndex = creatorsToSave.findIndex((candidate) => candidate.id === creatorObj.id);
        if (priorIndex >= 0) creatorsToSave[priorIndex] = creatorObj;
        else creatorsToSave.push(creatorObj);

        if (isDup && duplicateAction === 'update') {
          updated++;
        } else {
          created++;
        }

        // Live progress updates
        if (i % 5 === 0 || i === rowsToProcess.length - 1) {
          const pct = 30 + Math.round(((i + 1) / rowsToProcess.length) * 55);
          setImportProgress(pct);
          setImportStatusText(`Đang import ${i + 1} / ${rowsToProcess.length} creator...`);
        }
      }

      // Save batch to IndexedDB via CreatorRepository
      setImportStatusText('Đang lưu dữ liệu vào IndexedDB browser storage...');
      await creatorRepository.saveBatch(creatorsToSave);
      setImportProgress(90);

      // Create import session metadata
      const session: ImportSession = {
        id: `import-${Date.now()}`,
        sourceType: sourceType === 'sheets' ? 'sheets' : 'excel',
        fileName: fileName || (sourceType === 'sheets' ? 'Google Sheet' : 'import.xlsx'),
        sheetName: selectedSheetName,
        importedAt: importedAtStr,
        importedBy: currentUser.name,
        totalRows: processedRows.length,
        createdRows: created,
        updatedRows: updated,
        skippedRows: skipped,
        errorRows: errorCount,
        status: errorCount === 0 ? 'Completed' : (created + updated > 0 ? 'Partial' : 'Failed'),
        errorDetails: errorReports.length > 0 ? errorReports : undefined
      };

      // Save session to IndexedDB via ImportRepository
      await importRepository.save(session);
      setCompletedSession(session);

      setImportProgress(100);
      setImportStatusText('Import hoàn tất thành công!');
      await new Promise((r) => setTimeout(r, 400));

      setIsImporting(false);
      setStep(6);
      onImportComplete(session);
    } catch (err: any) {
      setIsImporting(false);
      onShowToast('Lỗi Import', 'Đã xảy ra sự cố khi ghi dữ liệu vào IndexedDB: ' + (err.message || ''), 'error');
    }
  };

  // -------------------------------------------------------------
  // RENDER UI STEPS
  // -------------------------------------------------------------

  const modalContent = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-[110] bg-white rounded-3xl shadow-2xl border border-rose-100/80 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Header Strip */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-md ${sourceType === 'sheets' ? 'bg-emerald-600 shadow-emerald-100' : 'bg-rose-500 shadow-rose-100'}`}>
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-800">
                  {sourceType === 'sheets' ? 'Import từ Google Sheet' : 'Import file Excel / CSV'}
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Có xem trước dữ liệu
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Kiểm tra cấu trúc và ghép cột trước khi lưu vào hệ thống
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Progress Bar */}
        <div className="px-6 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between text-xs font-medium text-slate-500">
          {[
            { num: 1, label: 'Nguồn & Upload' },
            { num: 2, label: 'Chọn Sheet' },
            { num: 3, label: 'Ghép cột (Mapping)' },
            { num: 4, label: 'Kiểm tra & Preview' },
            { num: 5, label: 'Import IndexedDB' },
            { num: 6, label: 'Hoàn tất' }
          ].map((s) => {
            const isCurrent = step === s.num;
            const isDone = step > s.num;
            return (
              <div key={s.num} className="flex items-center gap-2">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    isDone
                      ? 'bg-emerald-500 text-white'
                      : isCurrent
                      ? 'bg-rose-500 text-white shadow-sm ring-4 ring-rose-100'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : s.num}
                </div>
                <span className={`hidden sm:inline ${isCurrent ? 'font-bold text-rose-600' : isDone ? 'text-slate-700' : 'text-slate-400'}`}>
                  {s.label}
                </span>
                {s.num < 6 && <div className="w-4 sm:w-8 h-[1px] bg-slate-200" />}
              </div>
            );
          })}
        </div>

        {/* Modal Main Body */}
        <div className="flex-1 overflow-y-auto p-6">

          {/* ================= STEP 1: SOURCE SELECTION & UPLOAD ================= */}
          {step === 1 && (
            <div className="space-y-6 max-w-2xl mx-auto py-2">
              <div className={`p-4 rounded-2xl border ${sourceType === 'sheets' ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
                <div className="flex items-start gap-3">
                  {sourceType === 'sheets' ? <Link className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" /> : <Sparkles className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />}
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">
                      {sourceType === 'sheets' ? 'Google Sheet dùng để theo dõi Booking' : 'Excel dùng để lọc Creator trên Kalodata'}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {sourceType === 'sheets'
                        ? 'Hệ thống đọc PIC, sản phẩm, vận đơn, lịch Air, link video và trạng thái để cập nhật tiến độ hợp tác.'
                        : 'Hệ thống đọc danh sách creator, giữ cả người 0 đơn, gộp người trùng và đưa vào Candidate Pool để tìm kiếm/chấm phù hợp.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Source Switcher Tabs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => { setSourceType('file'); setImportType('creator_discovery'); }}
                  className={`py-3.5 px-4 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 border-2 ${
                    sourceType === 'file'
                      ? 'bg-rose-50 text-rose-700 border-rose-400 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-rose-200'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Tải file Excel / CSV
                </button>
                <button
                  type="button"
                  onClick={() => { setSourceType('sheets'); setImportType('booking_operations'); }}
                  className={`py-3.5 px-4 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-2 border-2 ${
                    sourceType === 'sheets'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-400 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-200'
                  }`}
                >
                  <Link className="w-4 h-4" />
                  Dán link Google Sheet
                </button>
              </div>

              {/* Source Tab 1: File Upload */}
              {sourceType === 'file' && (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const dropped = e.dataTransfer.files?.[0];
                      if (dropped) processUploadedFile(dropped);
                    }}
                    className="border-2 border-dashed border-rose-300 hover:border-rose-500 bg-rose-50/40 hover:bg-rose-50 rounded-3xl p-8 text-center transition-all cursor-pointer flex flex-col items-center justify-center"
                    onClick={() => document.getElementById(fileInputId)?.click()}
                  >
                    <input
                      id={fileInputId}
                      type="file"
                      accept=".xlsx, .xls, .csv"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <div className="w-16 h-16 rounded-2xl bg-white shadow-md border border-rose-100 flex items-center justify-center text-rose-500 mb-3 group-hover:scale-105 transition-transform">
                      <Upload className="w-8 h-8" />
                    </div>
                    <h3 className="text-base font-bold text-slate-800 mb-1">
                      Kéo thả file Excel / CSV vào đây
                    </h3>
                    <p className="text-xs text-slate-500 max-w-sm mb-4">
                      {importType === 'creator_discovery'
                        ? 'Hỗ trợ file xuất từ Kalodata, FastData, Shoplus hoặc danh sách KOC tiềm năng'
                        : 'Hỗ trợ file quản lý Booking SAKOS, chiến dịch KOC, theo dõi vận đơn và lịch Air'}
                    </p>
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold shadow-sm shadow-rose-200 hover:bg-rose-600 transition-colors">
                      <FileSpreadsheet className="w-4 h-4" />
                      Chọn file từ máy tính
                    </span>
                  </div>

                  {/* Sample file buttons */}
                  <div className="space-y-2">
                    {/* Kalodata Sample */}
                    <div className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 text-rose-900">
                        <Sparkles className="w-4 h-4 text-rose-600 shrink-0" />
                        <div>
                          <strong className="text-rose-950 font-bold">Mẫu Kalodata Discovery:</strong>
                          <span className="text-rose-700 ml-1">Chuẩn 10 cột Kalodata (Tài khoản NST, Doanh số, Tương tác...)</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                        <button
                          type="button"
                          onClick={handleUseKalodataSampleDirectly}
                          className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-semibold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Dùng thử Kalodata
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadKalodataSampleFile}
                          className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-white hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Tải .xlsx
                        </button>
                      </div>
                    </div>

                    {/* Booking Sample */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2 text-slate-700">
                        <FileSpreadsheet className="w-4 h-4 text-purple-600 shrink-0" />
                        <div>
                          <strong className="text-slate-800 font-bold">Mẫu Booking Operations:</strong>
                          <span className="text-slate-600 ml-1">Chuẩn 25 cột SAKOS (Mã vận đơn, Lịch Air, Sản phẩm, Báo giá...)</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                        <button
                          type="button"
                          onClick={handleUseSampleFileDirectly}
                          className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-800 font-semibold transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Dùng thử Booking
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadSampleFile}
                          className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-semibold border border-slate-200 transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Tải .xlsx
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Source Tab 2: Google Sheet Public Link */}
              {sourceType === 'sheets' && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-4">
                    <label className="block text-xs font-bold text-slate-700">
                      Dán đường dẫn Google Sheet
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={googleSheetUrl}
                        onChange={(e) => setGoogleSheetUrl(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMd.../edit#gid=0"
                        className="w-full pl-9 pr-4 py-3 rounded-xl border border-emerald-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 bg-white font-mono"
                      />
                      <Link className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1 text-slate-600">
                        🔒 Bảo mật: CHỈ đọc từ domain <strong>docs.google.com</strong>
                      </span>
                      <button
                        type="button"
                        onClick={handleUseSampleGoogleSheet}
                        className="text-emerald-700 hover:text-emerald-800 font-bold underline"
                      >
                        Dán link Google Sheet mẫu
                      </button>
                    </div>

                    {sheetFetchError && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>{sheetFetchError}</div>
                      </div>
                    )}

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        disabled={!googleSheetUrl.trim() || isFetchingSheet}
                        onClick={handleFetchGoogleSheet}
                        className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition-all"
                      >
                        {isFetchingSheet ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Đang kết nối & đọc Google Sheet...
                          </>
                        ) : (
                          <>
                            <ArrowRight className="w-4 h-4" />
                            Đọc dữ liệu Google Sheet
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Private Sheet Notice */}
                  <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-800 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Lưu ý về quyền truy cập:</strong> Giai đoạn hiện tại hỗ trợ các Sheet được chia sẻ ở chế độ{' '}
                      <em>"Bất kỳ ai có đường liên kết đều có thể xem" (Viewer)</em>. Google Sheet riêng tư (Private) sẽ được hỗ trợ sau khi kết nối tài khoản Google Workspace.
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= STEP 2: CHOOSE SHEET ================= */}
          {step === 2 && (
            <div className="space-y-5 max-w-3xl mx-auto py-2">
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  Chọn Sheet cần Import từ file: <span className="text-rose-600">{fileName}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  File chứa {sheetsList.length} trang tính. Vui lòng chọn đúng sheet chứa danh sách booking của nhân sự bạn muốn import.
                </p>
              </div>

              <div className="space-y-3">
                {sheetsList.map((s) => {
                  const isSelected = selectedSheetName === s.name;
                  return (
                    <div
                      key={s.name}
                      onClick={() => setSelectedSheetName(s.name)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-rose-400 bg-rose-50/40 ring-2 ring-rose-100'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                            isSelected
                              ? 'border-rose-500 bg-rose-500 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-rose-500" />
                            {s.name}
                          </h4>
                          <span className="text-xs text-slate-500">
                            Ước tính: <strong>{s.rowCount}</strong> dòng dữ liệu • <strong>{s.colCount}</strong> cột
                          </span>
                        </div>
                      </div>

                      {/* Preview mini badges */}
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-100/70 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                        <TableIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span>Sẵn sàng parse</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 flex items-center justify-between border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Chọn file khác
                </button>
                <button
                  type="button"
                  disabled={!selectedSheetName}
                  onClick={handleSelectSheetAndProceed}
                  className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-sm flex items-center gap-1.5"
                >
                  Tiếp tục ghép cột (Mapping)
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================= STEP 3: COLUMN MAPPING ================= */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Ghép nối cột dữ liệu (Column Mapping)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Sheet: <strong>{selectedSheetName}</strong> ({fileHeaders.length} cột). Hệ thống tự động gợi ý trường phù hợp dựa theo tên tiêu đề.
                  </p>
                </div>
                <div className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200/80 self-start">
                  Đã ghép: {Object.values(columnMapping).filter((v) => v !== 'ignore').length} / {fileHeaders.length} cột
                </div>
              </div>

              {/* Mapping Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs max-h-[50vh] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-slate-600 font-bold">
                    <tr>
                      <th className="p-3 w-1/4">Tiêu đề cột trong File</th>
                      <th className="p-3 w-1/3">Giá trị mẫu (Sample Data)</th>
                      <th className="p-3 w-1/3">Ghép sang trường hệ thống</th>
                      <th className="p-3 w-20 text-center">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fileHeaders.map((header, colIdx) => {
                      const currentMapped = columnMapping[header] || 'ignore';
                      const isIgnored = currentMapped === 'ignore';
                      const samples = sampleRowsForMapping
                        .map((row) => row[colIdx])
                        .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
                        .slice(0, 2);

                      return (
                        <tr key={header} className={`hover:bg-slate-50/70 transition-colors ${isIgnored ? 'opacity-60 bg-slate-50/30' : ''}`}>
                          <td className="p-3 font-semibold text-slate-800">
                            <span className="px-2 py-1 rounded-md bg-slate-100 font-mono text-[11px] text-slate-700">
                              {header}
                            </span>
                          </td>
                          <td className="p-3 text-slate-500">
                            {samples.length > 0 ? (
                              <span className="line-clamp-2 text-[11px] text-slate-600 italic">
                                "{samples.join('", "')}"
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">(Trống)</span>
                            )}
                          </td>
                          <td className="p-3">
                            <select
                              value={currentMapped}
                              onChange={(e) => handleMappingChange(header, e.target.value)}
                              className={`w-full py-1.5 px-3 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 ${
                                isIgnored
                                  ? 'border-slate-200 text-slate-400 bg-slate-50'
                                  : 'border-rose-300 text-rose-900 bg-rose-50/30 focus:ring-rose-400'
                              }`}
                            >
                              <option value="ignore">-- Bỏ qua cột này (Ignore) --</option>
                              {SYSTEM_FIELD_DEFINITIONS.map((def) => (
                                <option key={def.key} value={def.key}>
                                  {def.label} {def.required ? '(Bắt buộc)' : ''} [{def.category}]
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-3 text-center">
                            {isIgnored ? (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
                                Bỏ qua
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 flex items-center justify-center gap-1">
                                <Check className="w-3 h-3" />
                                Đã ghép
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Chọn lại Sheet
                </button>
                <button
                  type="button"
                  onClick={handleValidateAndProceedToPreview}
                  className="px-5 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-sm flex items-center gap-1.5"
                >
                  Kiểm tra & Xem trước (Preview)
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================= STEP 4: PREVIEW & VALIDATION ================= */}
          {step === 4 && (
            <div className="space-y-4">
              {/* Validation Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-2.5">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium">Tổng dòng</span>
                  <div className="text-lg font-bold text-slate-800">{processedRows.length}</div>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[11px] text-emerald-700 font-medium">Hợp lệ</span>
                  <div className="text-lg font-bold text-emerald-800">{validRowsCount}</div>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
                  <span className="text-[11px] text-blue-700 font-medium">Creator mới</span>
                  <div className="text-lg font-bold text-blue-800">{newCount}</div>
                </div>
                <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200">
                  <span className="text-[11px] text-purple-700 font-medium">Trùng trong Sheet / hệ thống</span>
                  <div className="text-lg font-bold text-purple-800">{duplicateCount}</div>
                </div>
                {importType === 'creator_discovery' && (
                  <div className="p-3 rounded-2xl bg-cyan-50 border border-cyan-200">
                    <span className="text-[11px] text-cyan-700 font-medium">Creator 0 đơn</span>
                    <div className="text-lg font-bold text-cyan-800">{zeroOrderCount}</div>
                  </div>
                )}
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                  <span className="text-[11px] text-amber-700 font-medium">Cần kiểm tra</span>
                  <div className="text-lg font-bold text-amber-800">{needReviewCount}</div>
                </div>
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                  <span className="text-[11px] text-rose-700 font-medium">Dòng lỗi</span>
                  <div className="text-lg font-bold text-rose-800">{errorCount}</div>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold text-slate-600">
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('all')}
                    className={`px-3 py-1 rounded-lg transition-colors ${previewFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'}`}
                  >
                    Tất cả ({processedRows.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('valid_new')}
                    className={`px-3 py-1 rounded-lg transition-colors ${previewFilter === 'valid_new' ? 'bg-white text-blue-700 shadow-xs' : 'hover:text-slate-900'}`}
                  >
                    Mới ({newCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('valid_duplicate')}
                    className={`px-3 py-1 rounded-lg transition-colors ${previewFilter === 'valid_duplicate' ? 'bg-white text-purple-700 shadow-xs' : 'hover:text-slate-900'}`}
                  >
                    Trùng ID ({duplicateCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('need_review')}
                    className={`px-3 py-1 rounded-lg transition-colors ${previewFilter === 'need_review' ? 'bg-white text-amber-700 shadow-xs' : 'hover:text-slate-900'}`}
                  >
                    Cần xem ({needReviewCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('error')}
                    className={`px-3 py-1 rounded-lg transition-colors ${previewFilter === 'error' ? 'bg-white text-rose-700 shadow-xs' : 'hover:text-slate-900'}`}
                  >
                    Lỗi ({errorCount})
                  </button>
                </div>

                {errorCount > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadErrorCsv}
                    className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Tải CSV Báo cáo Lỗi ({errorCount})
                  </button>
                )}
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-xs max-h-[44vh] overflow-y-auto">
                {importType === 'creator_discovery' ? (
                  /* ======================================================== */
                  /* CREATOR DISCOVERY PREVIEW TABLE (Kalodata / Excel)        */
                  /* Chỉ hiển thị Creator, Username, Followers, GMV, Engagement, */
                  /* Video Count, Views, TikTok, Kalodata, Data Period, Status  */
                  /* KHÔNG hiển thị Sản phẩm, Vận đơn, Lịch Air, Ads Code       */
                  /* ======================================================== */
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-slate-600 font-bold">
                      <tr>
                        <th className="p-3 w-10 text-center">#</th>
                        <th className="p-3">Creator</th>
                        <th className="p-3">Username / ID</th>
                        <th className="p-3">Followers</th>
                        <th className="p-3">GMV</th>
                        <th className="p-3">Engagement</th>
                        <th className="p-3 text-center">Video Count</th>
                        <th className="p-3">Views</th>
                        <th className="p-3 text-center">TikTok</th>
                        <th className="p-3 text-center">Kalodata</th>
                        <th className="p-3">Data Period</th>
                        <th className="p-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPreviewRows.slice(0, 100).map((row) => (
                        <tr key={row.rowNumber} className="hover:bg-rose-50/20 transition-colors">
                          <td className="p-3 text-center font-mono text-[11px] text-slate-400">
                            {row.rowNumber}
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-800">
                              {row.creatorName || row.creatorId}
                            </div>
                            <span className="inline-block text-[10px] text-rose-600 font-semibold bg-rose-50 px-1.5 py-0.5 rounded mt-0.5">
                              Kalodata Discovery
                            </span>
                          </td>
                          <td className="p-3">
                            <span className="font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {row.creatorId || <span className="text-rose-500 font-normal italic">Thiếu ID</span>}
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-slate-700">
                            {row.followersRaw || (row.followersValue ? `${row.followersValue.toLocaleString()}` : '—')}
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-emerald-700">
                              {row.gmvRaw || '0 ₫'}
                            </div>
                            {row.gmvValue > 0 && (
                              <div className="text-[10px] text-slate-400">
                                ≈ {formatVNDShort(row.gmvValue)}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-slate-700 font-medium">
                            {row.engagementRateRaw || '—'}
                          </td>
                          <td className="p-3 text-center font-semibold text-slate-700">
                            {row.videoCount !== undefined ? row.videoCount : '—'}
                          </td>
                          <td className="p-3 text-slate-700">
                            {row.viewsRaw || (row.viewsValue ? `${row.viewsValue.toLocaleString()}` : '—')}
                          </td>
                          <td className="p-3 text-center">
                            {row.tiktokUrl ? (
                              <a
                                href={row.tiktokUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                title="Mở TikTok"
                              >
                                <ExternalLink className="w-3.5 h-3.5 text-slate-600" />
                              </a>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            {row.kalodataUrl ? (
                              <a
                                href={row.kalodataUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors"
                                title="Mở chi tiết trên Kalodata"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="text-[11px] font-mono text-slate-600 whitespace-nowrap">
                              {row.dataPeriod || '26/07/2026 – 24/08/2026'}
                            </div>
                            <span className="text-[10px] text-slate-400">Source: Kalodata</span>
                          </td>
                          <td className="p-3 text-center">
                            {row.status === 'valid_new' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                                Mới
                              </span>
                            )}
                            {row.status === 'valid_duplicate' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">
                                Trùng ID
                              </span>
                            )}
                            {row.status === 'need_review' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800" title={row.errorReason}>
                                Cần xem
                              </span>
                            )}
                            {row.status === 'error' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700" title={row.errorReason}>
                                Lỗi
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  /* ======================================================== */
                  /* BOOKING OPERATIONS PREVIEW TABLE                         */
                  /* Hiển thị Sản phẩm, Vận đơn, Lịch Air, Link Air, Code Ads  */
                  /* ======================================================== */
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10 text-slate-600 font-bold">
                      <tr>
                        <th className="p-3 w-12 text-center">Dòng</th>
                        <th className="p-3">ID Creator</th>
                        <th className="p-3">Thông tin / SĐT</th>
                        <th className="p-3">GMV 30D</th>
                        <th className="p-3">Sản phẩm & Vận đơn</th>
                        <th className="p-3">Lịch Air & Link</th>
                        <th className="p-3 text-center">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredPreviewRows.slice(0, 100).map((row) => (
                        <tr key={row.rowNumber} className="hover:bg-slate-50/70 transition-colors">
                          <td className="p-3 text-center font-mono text-[11px] text-slate-400">
                            {row.rowNumber}
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-800">
                              {row.creatorId || <span className="text-rose-500 font-normal italic">Thiếu ID</span>}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[150px]">
                              PIC: {row.owner || 'Chưa gán'}
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-medium text-slate-700">
                              {row.name || '—'}
                            </div>
                            {row.phone && (
                              <div className="text-[11px] text-emerald-700 font-mono">
                                📞 {row.phone}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-800">
                              {row.gmvRaw || '0 ₫'}
                            </div>
                            {row.gmvValue > 0 && (
                              <div className="text-[10px] text-slate-400">
                                ≈ {formatVNDShort(row.gmvValue)}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="font-medium text-slate-800">
                              {row.productName}
                            </div>
                            {row.trackingCode && (
                              <div className="text-[11px] text-purple-700 font-mono">
                                📦 {row.trackingCode}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            {row.plannedPostDate ? (
                              <div className="text-[11px] text-slate-700">
                                Air: {row.plannedPostDate}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">Chưa có lịch</span>
                            )}
                            {row.publishedContentUrl && (
                              <a
                                href={row.publishedContentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5"
                              >
                                Đã có link Air <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            {row.status === 'valid_new' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                                Mới
                              </span>
                            )}
                            {row.status === 'valid_duplicate' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700">
                                Trùng ID
                              </span>
                            )}
                            {row.status === 'need_review' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800" title={row.errorReason}>
                                Cần xem
                              </span>
                            )}
                            {row.status === 'error' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700" title={row.errorReason}>
                                Lỗi
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Duplicate Handling Configuration */}
              <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                  <SlidersHorizontal className="w-4 h-4 text-purple-600" />
                  Phương án xử lý Creator trùng username/link trong Sheet hoặc đã có trong hệ thống ({duplicateCount} dòng):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                  <label
                    onClick={() => setDuplicateAction('update')}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                      duplicateAction === 'update'
                        ? 'border-purple-500 bg-white shadow-xs text-purple-900 font-bold'
                        : 'border-slate-200 hover:bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="dupAction"
                      checked={duplicateAction === 'update'}
                      onChange={() => setDuplicateAction('update')}
                      className="accent-purple-600"
                    />
                    <div>
                      <div>Cập nhật (Update existing)</div>
                      <div className="text-[10px] font-normal text-slate-500">Mặc định • Giữ lịch sử, cập nhật GMV & mã vận đơn</div>
                    </div>
                  </label>

                  <label
                    onClick={() => setDuplicateAction('skip')}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                      duplicateAction === 'skip'
                        ? 'border-purple-500 bg-white shadow-xs text-purple-900 font-bold'
                        : 'border-slate-200 hover:bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="dupAction"
                      checked={duplicateAction === 'skip'}
                      onChange={() => setDuplicateAction('skip')}
                      className="accent-purple-600"
                    />
                    <div>
                      <div>Bỏ qua (Skip)</div>
                      <div className="text-[10px] font-normal text-slate-500">Không ghi đè các creator đã có trong hệ thống</div>
                    </div>
                  </label>

                  <label
                    onClick={() => setDuplicateAction('create_new')}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center gap-2.5 ${
                      duplicateAction === 'create_new'
                        ? 'border-purple-500 bg-white shadow-xs text-purple-900 font-bold'
                        : 'border-slate-200 hover:bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="dupAction"
                      checked={duplicateAction === 'create_new'}
                      onChange={() => setDuplicateAction('create_new')}
                      className="accent-purple-600"
                    />
                    <div>
                      <div>Tạo mới bản ghi (Create new)</div>
                      <div className="text-[10px] font-normal text-slate-500">Thêm bản ghi độc lập cho chiến dịch mới</div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Sửa Mapping
                </button>
                <button
                  type="button"
                  disabled={validRowsCount === 0}
                  onClick={handleExecuteImport}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-purple-600 hover:from-rose-600 hover:to-purple-700 text-white font-bold text-xs shadow-md shadow-rose-200 flex items-center gap-2"
                >
                  <Database className="w-4 h-4" />
                  Tiến hành Import ({validRowsCount} dòng) vào IndexedDB
                </button>
              </div>
            </div>
          )}

          {/* ================= STEP 5: IMPORT EXECUTION ANIMATION ================= */}
          {step === 5 && (
            <div className="py-12 px-4 max-w-md mx-auto text-center space-y-6">
              <div className="w-20 h-20 rounded-3xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center text-rose-500 mx-auto shadow-inner animate-pulse">
                <Database className="w-10 h-10 animate-bounce" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-800">
                  Đang ghi dữ liệu vào IndexedDB
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {importStatusText}
                </p>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden p-0.5 border border-slate-200">
                <div
                  className="bg-gradient-to-r from-rose-500 to-purple-600 h-full rounded-full transition-all duration-300"
                  style={{ width: `${importProgress}%` }}
                />
              </div>

              <div className="text-xs font-mono text-slate-400">
                {importProgress}% hoàn thành • Lưu trữ persistent trình duyệt
              </div>
            </div>
          )}

          {/* ================= STEP 6: RESULT & DATA LINEAGE ================= */}
          {step === 6 && completedSession && (
            <div className="space-y-6 max-w-2xl mx-auto py-4">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-500 border-2 border-emerald-200 flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-bold text-slate-800">
                  Import dữ liệu thành công!
                </h3>
                <p className="text-xs text-slate-500">
                  Dữ liệu đã được lưu vào <strong>IndexedDB</strong>. Trang danh sách Creators và Dashboard đã được cập nhật ngay lập tức.
                </p>
              </div>

              {/* Statistics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-xs text-slate-500 font-medium">Tổng xử lý</div>
                  <div className="text-xl font-bold text-slate-800 mt-0.5">{completedSession.totalRows}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                  <div className="text-xs text-emerald-700 font-medium">Tạo mới</div>
                  <div className="text-xl font-bold text-emerald-800 mt-0.5">+{completedSession.createdRows}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 text-center">
                  <div className="text-xs text-purple-700 font-medium">Cập nhật</div>
                  <div className="text-xl font-bold text-purple-800 mt-0.5">{completedSession.updatedRows}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-100 border border-slate-200 text-center">
                  <div className="text-xs text-slate-500 font-medium">Bỏ qua / Lỗi</div>
                  <div className="text-xl font-bold text-slate-600 mt-0.5">
                    {completedSession.skippedRows + completedSession.errorRows}
                  </div>
                </div>
              </div>

              {/* Data Lineage Card */}
              <div className="p-4 rounded-2xl bg-rose-50/40 border border-rose-100 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <Database className="w-4 h-4 text-rose-500" />
                  Nguồn gốc dữ liệu (Data Lineage Tag):
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-600 pt-1">
                  <div>
                    Nguồn: <strong className="text-slate-800">{completedSession.sourceType.toUpperCase()}</strong>
                  </div>
                  <div>
                    File: <strong className="text-slate-800">{completedSession.fileName}</strong>
                  </div>
                  <div>
                    Sheet: <strong className="text-slate-800">{completedSession.sheetName}</strong>
                  </div>
                  <div>
                    Người import: <strong className="text-slate-800">{completedSession.importedBy}</strong>
                  </div>
                  <div>
                    Thời gian: <strong className="text-slate-800">{completedSession.importedAt}</strong>
                  </div>
                  <div>
                    Lưu trữ: <strong className="text-emerald-700">IndexedDB (Offline Persistent)</strong>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigateToCreators();
                  }}
                  className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs shadow-md shadow-rose-200 flex items-center justify-center gap-2 transition-all"
                >
                  <Eye className="w-4 h-4" />
                  Xem danh sách Creators vừa Import
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setWorkbook(null);
                    setFile(null);
                  }}
                  className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs border border-slate-200 flex items-center justify-center gap-2 transition-all"
                >
                  <Upload className="w-4 h-4" />
                  Import thêm file / sheet khác
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
