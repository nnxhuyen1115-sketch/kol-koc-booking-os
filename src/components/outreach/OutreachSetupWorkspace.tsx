import React, { useState, useRef } from 'react';
import {
  Sparkles,
  MessageSquare,
  Wand2,
  Sliders,
  Copy,
  Check,
  RotateCcw,
  Edit3,
  CheckCircle2,
  Users,
  Eye,
  Send,
  Package,
  Layers,
  Building2,
  Clock,
  ArrowRight,
  HelpCircle,
  ShieldCheck,
  ChevronDown,
  Coins,
  DollarSign,
  Percent
} from 'lucide-react';
import {
  Company,
  Campaign,
  Creator,
  Product,
  ProductCampaignInfo,
  PersonalizationLevel,
  OutreachQueueItem,
  CompensationType
} from '../../types';
import {
  DEFAULT_OUTREACH_TEMPLATE,
  TEMPLATE_VARIABLES,
  fillTemplateVariables,
  generatePersonalizedMessage,
  formatCommissionRate,
  formatCurrencyDisplay
} from '../../data/mockOutreachData';
import { ProductCampaignSection } from '../campaigns/ProductCampaignSection';

interface OutreachSetupWorkspaceProps {
  activeCompany: Company;
  companies: Company[];
  campaigns: Campaign[];
  products: Product[];
  creators: Creator[];
  onGenerateSuccess: (newItems: OutreachQueueItem[]) => void;
  onShowToast: (title: string, desc?: string, type?: 'success' | 'info') => void;
}

export const OutreachSetupWorkspace: React.FC<OutreachSetupWorkspaceProps> = ({
  activeCompany,
  companies,
  campaigns,
  products,
  creators,
  onGenerateSuccess,
  onShowToast
}) => {
  // Campaign & Company selection
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>(activeCompany.id);
  const currentCompany = companies.find((c) => c.id === selectedCompanyId) || activeCompany;
  const companyCampaigns = campaigns.filter((c) => c.companyId === currentCompany.id);
  const companyProducts = products.filter((p) => p.companyId === currentCompany.id);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    companyCampaigns[0]?.id || campaigns[0]?.id || 'camp-1'
  );
  const currentCampaign =
    companyCampaigns.find((c) => c.id === selectedCampaignId) || companyCampaigns[0] || campaigns[0];

  // Product Info State
  const defaultProduct = companyProducts[0] || products[0];
  const [productInfo, setProductInfo] = useState<ProductCampaignInfo>({
    productName: defaultProduct?.name || 'STARGO GARDIS - Balo Du Lịch Pro Ultra 35L',
    productUrl: 'https://travelgear.vn/products/stargo-gardis-35l',
    productImage:
      defaultProduct?.image ||
      'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=500&auto=format&fit=crop&q=80',
    productPrice: defaultProduct?.price ? `${defaultProduct.price.toLocaleString('vi-VN')} VND` : '890.000 VND',
    category: defaultProduct?.category || 'Balo & Túi Du Lịch',
    shortDescription:
      defaultProduct?.description ||
      'Balo chuyên dụng dung tích 35L có ngăn laptop chống sốc riêng, đệm lưng công thái học thoáng khí, chống nước chuẩn IPX5.',
    usp:
      defaultProduct?.usp ||
      'Chống thấm nước vượt trội, ngăn mở 180 độ dạng vali, đệm lưng chống mỏi đường dài',
    targetCustomer:
      defaultProduct?.targetCustomer ||
      'Traveler thích đi phượt 3-5 ngày, dân trekking, nomad digital',
    bookingTarget: defaultProduct?.bookingTarget || currentCampaign?.targetCreators || 50,
    collaborationPolicy:
      defaultProduct?.samplePolicy ||
      'Gửi tặng miễn phí 01 sản phẩm trải nghiệm + hoa hồng affiliate hấp dẫn theo từng video review chất lượng.',
    compensationType: 'Affiliate Commission',
    commissionRate: defaultProduct?.commissionRate ? `${defaultProduct.commissionRate}%` : '8%',
    tiktokOrganicCommissionRate: defaultProduct?.tiktokOrganicCommissionRate ?? 8,
    tiktokAdsCommissionRate: defaultProduct?.tiktokAdsCommissionRate ?? 2,
    shopeeCommissionRate: defaultProduct?.shopeeCommissionRate ?? 5,
    otherPlatformCompensation: defaultProduct?.otherPlatformCompensation,
    includeCommissionInOutreach: defaultProduct?.includeCommissionInOutreach ?? true,
    bookingFee: '—',
    compensationNote: ''
  });

  // Message Template State
  const [template, setTemplate] = useState<string>(DEFAULT_OUTREACH_TEMPLATE);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [showVariableDropdown, setShowVariableDropdown] = useState(false);

  // AI Personalization Settings
  const [aiEnabled, setAiEnabled] = useState<boolean>(true);
  const [personalizationLevel, setPersonalizationLevel] = useState<PersonalizationLevel>('Vừa');
  const [followUpOption, setFollowUpOption] = useState<string>('3 ngày');

  // Compensation Inclusion Toggle: "Đưa thông tin hoa hồng vào tin nhắn"
  // Default: ON if commission is configured
  const isCompensationConfigured = Boolean(
    (productInfo.compensationType && productInfo.compensationType !== 'Chưa cấu hình') ||
    productInfo.tiktokOrganicCommissionRate !== undefined ||
    productInfo.tiktokAdsCommissionRate !== undefined ||
    productInfo.shopeeCommissionRate !== undefined
  );
  const [includeCompensation, setIncludeCompensation] = useState<boolean>(true);

  // Preview State
  const sampleCreators = creators.filter((c) => c.companyId === currentCompany.id);
  const previewCreatorList = sampleCreators.length > 0 ? sampleCreators : creators;
  const [previewCreatorId, setPreviewCreatorId] = useState<string>(previewCreatorList[0]?.id || 'c-1');
  const previewCreator = previewCreatorList.find((c) => c.id === previewCreatorId) || previewCreatorList[0];

  // Preferred contact channel for preview creator
  const previewPreferredChannel =
    previewCreator?.contact?.zalo || previewCreator?.contact?.phone
      ? 'Zalo'
      : previewCreator?.contact?.tiktok
      ? 'TikTok'
      : previewCreator?.contact?.email
      ? 'Email'
      : 'Instagram';

  // Custom edited AI message in preview
  const [isEditingAiMessage, setIsEditingAiMessage] = useState(false);
  const [customAiMessage, setCustomAiMessage] = useState<string>('');
  const [previewApproved, setPreviewApproved] = useState(false);

  // Creator selection for bulk generation
  // Qualified creators
  const qualifiedCreators = previewCreatorList.filter(
    (c) => c.status === 'qualified' || c.status === 'new' || c.status === 'ready_to_contact'
  );
  const [selectionMode, setSelectionMode] = useState<'all_qualified' | 'manual'>('all_qualified');
  const [selectedCreatorIds, setSelectedCreatorIds] = useState<string[]>(
    qualifiedCreators.map((c) => c.id)
  );

  // Generation Progress Modal State
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressCount, setProgressCount] = useState(0);
  const [totalToGenerate, setTotalToGenerate] = useState(0);

  // Helper to insert variable into template
  const handleInsertVariable = (variableKey: string) => {
    if (!textareaRef.current) {
      setTemplate((prev) => prev + ` ${variableKey}`);
      return;
    }

    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const newText = template.substring(0, start) + variableKey + template.substring(end);
    setTemplate(newText);
    setShowVariableDropdown(false);

    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = start + variableKey.length;
        textareaRef.current.selectionEnd = start + variableKey.length;
      }
    }, 50);
  };

  // Compute original template with variables filled for preview
  const originalPreviewMessage = fillTemplateVariables(template, {
    creatorName: previewCreator ? previewCreator.fullName : 'Linh Châu',
    companyName: currentCompany.name,
    productName: productInfo.productName,
    campaignName: currentCampaign.name,
    creatorCategory: previewCreator ? (previewCreator.category || previewCreator.niche) : 'Du lịch & Trải nghiệm',
    productPrice: productInfo.productPrice,
    commissionRate: productInfo.commissionRate,
    tiktokOrganicCommissionRate: productInfo.tiktokOrganicCommissionRate,
    tiktokAdsCommissionRate: productInfo.tiktokAdsCommissionRate,
    shopeeCommissionRate: productInfo.shopeeCommissionRate,
    bookingFee: productInfo.bookingFee,
    compensationType: productInfo.compensationType
  });

  // Compute AI personalized message
  const generatedAiMessage = aiEnabled
    ? generatePersonalizedMessage(
        template,
        previewCreator,
        productInfo,
        currentCompany.name,
        currentCampaign.name,
        personalizationLevel,
        includeCompensation && isCompensationConfigured
      )
    : originalPreviewMessage;

  const currentDisplayedAiMessage = isEditingAiMessage ? customAiMessage : generatedAiMessage;

  // Handle Regenerate
  const handleRegenerate = () => {
    setIsEditingAiMessage(false);
    setPreviewApproved(false);
    onShowToast(
      'AI vừa tái tạo tin nhắn!',
      `Đã áp dụng mức cá nhân hóa ${personalizationLevel} cho ${previewCreator?.fullName}.`,
      'info'
    );
  };

  // Handle Approve Preview
  const handleApprovePreview = () => {
    setPreviewApproved(true);
    onShowToast(
      'Đã duyệt tin nhắn mẫu!',
      `Tin nhắn cho ${previewCreator?.fullName} đã sẵn sàng trong hàng đợi.`,
      'success'
    );
  };

  // Handle Toggle Creator Selection
  const handleToggleCreator = (creatorId: string) => {
    setSelectedCreatorIds((prev) =>
      prev.includes(creatorId) ? prev.filter((id) => id !== creatorId) : [...prev, creatorId]
    );
  };

  const handleSelectAllQualified = () => {
    setSelectionMode('all_qualified');
    setSelectedCreatorIds(qualifiedCreators.map((c) => c.id));
  };

  // Start Generation Process
  const handleStartGeneration = () => {
    const targetIds =
      selectionMode === 'all_qualified' ? qualifiedCreators.map((c) => c.id) : selectedCreatorIds;

    if (targetIds.length === 0) {
      onShowToast('Chưa chọn creator', 'Vui lòng chọn ít nhất 01 creator để tạo tin nhắn.', 'info');
      return;
    }

    setTotalToGenerate(targetIds.length);
    setProgressCount(0);
    setIsGenerating(true);

    // Mock progress simulation
    let current = 0;
    const interval = setInterval(() => {
      current += Math.max(1, Math.floor(targetIds.length / 5));
      if (current >= targetIds.length) {
        current = targetIds.length;
        setProgressCount(current);
        clearInterval(interval);

        setTimeout(() => {
          setIsGenerating(false);

          // Build generated queue items
          const newItems: OutreachQueueItem[] = targetIds.map((cId, idx) => {
            const cr = creators.find((c) => c.id === cId) || previewCreatorList[0];
            const hasPhoneOrZalo = Boolean(cr.contact?.zalo || cr.contact?.phone);
            const hasTikTok = Boolean(cr.contact?.tiktok);
            const hasEmail = Boolean(cr.contact?.email);
            const hasInstagram = Boolean(cr.contact?.instagram);

            const available: ('Zalo' | 'TikTok' | 'Email' | 'Instagram')[] = [];
            if (hasPhoneOrZalo) available.push('Zalo');
            if (hasTikTok) available.push('TikTok');
            if (hasEmail) available.push('Email');
            if (hasInstagram) available.push('Instagram');

            const channel: any = available[0] || 'Không có kênh';

            const personalized = aiEnabled
              ? generatePersonalizedMessage(
                  template,
                  cr,
                  productInfo,
                  currentCompany.name,
                  currentCampaign.name,
                  personalizationLevel,
                  includeCompensation && isCompensationConfigured
                )
              : fillTemplateVariables(template, {
                  creatorName: cr.fullName,
                  companyName: currentCompany.name,
                  productName: productInfo.productName,
                  campaignName: currentCampaign.name,
                  creatorCategory: cr.category || cr.niche,
                  productPrice: productInfo.productPrice,
                  commissionRate: productInfo.commissionRate,
                  tiktokOrganicCommissionRate: productInfo.tiktokOrganicCommissionRate,
                  tiktokAdsCommissionRate: productInfo.tiktokAdsCommissionRate,
                  shopeeCommissionRate: productInfo.shopeeCommissionRate,
                  bookingFee: productInfo.bookingFee,
                  compensationType: productInfo.compensationType
                });

            return {
              id: `q-gen-${Date.now()}-${idx}`,
              creatorId: cr.id,
              creatorName: cr.fullName,
              creatorUsername: cr.username,
              creatorAvatar: cr.avatar,
              creatorNiche: cr.category || cr.niche,
              creatorCategory: cr.category || cr.niche,
              companyId: currentCompany.id,
              companyName: currentCompany.name,
              campaignId: currentCampaign.id,
              campaignName: currentCampaign.name,
              productName: productInfo.productName,
              productPrice: productInfo.productPrice,
              compensationType: productInfo.compensationType,
              commissionRate: productInfo.commissionRate,
              tiktokOrganicCommissionRate: productInfo.tiktokOrganicCommissionRate,
              tiktokAdsCommissionRate: productInfo.tiktokAdsCommissionRate,
              shopeeCommissionRate: productInfo.shopeeCommissionRate,
              otherPlatformCompensation: productInfo.otherPlatformCompensation,
              includeCommissionInOutreach: includeCompensation,
              bookingFee: productInfo.bookingFee,
              compensationNote: productInfo.compensationNote,
              channel: channel,
              availableChannels: available,
              contactInfo: {
                zalo: cr.contact?.zalo || cr.contact?.phone,
                tiktok: cr.contact?.tiktok,
                email: cr.contact?.email,
                instagram: cr.contact?.instagram,
                phone: cr.contact?.phone
              },
              hasContact: available.length > 0,
              messageStatus: 'Đã tạo',
              contactStatus: 'Ready to Contact',
              originalTemplate: template,
              personalizedMessage: personalized,
              personalizationLevel: personalizationLevel,
              approved: false,
              followUpDays: followUpOption,
              note: `Được tạo tự động bằng AI Personalization (${personalizationLevel}).`
            };
          });

          onGenerateSuccess(newItems);
          onShowToast(
            'Tạo tin nhắn thành công!',
            `Đã cá nhân hóa và chuyển ${newItems.length} creator vào Hàng đợi Outreach.`,
            'success'
          );
        }, 400);
      } else {
        setProgressCount(current);
      }
    }, 180);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Workspace Header */}
      <div className="bg-gradient-to-r from-rose-500/10 via-pink-500/10 to-purple-500/10 rounded-2xl p-6 border border-rose-100/80 shadow-xs relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-gradient-to-br from-rose-300/20 via-pink-200/20 to-transparent rounded-full blur-3xl -z-10" />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-xs">
                <Wand2 className="w-5 h-5" />
              </span>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Thiết Lập Tiếp Cận & Cá Nhân Hóa AI
              </h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                AI Outreach Studio
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
              Thiết lập thông tin sản phẩm, kịch bản mẫu và để AI cá nhân hóa nội dung mời booking
              cho từng KOC dựa trên tệp khán giả, phong cách video và lịch sử hợp tác.
            </p>
          </div>

          {/* Company & Campaign Quick Switcher */}
          <div className="flex flex-wrap items-center gap-2.5 bg-white/80 backdrop-blur-xs p-2 rounded-xl border border-rose-200/60 shadow-2xs">
            <div className="flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-700">
              <Building2 className="w-3.5 h-3.5 text-rose-500" />
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="bg-transparent font-bold text-slate-900 focus:outline-none cursor-pointer"
              >
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="h-4 w-px bg-rose-200" />

            <div className="flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-700">
              <Layers className="w-3.5 h-3.5 text-purple-500" />
              <select
                value={selectedCampaignId}
                onChange={(e) => setSelectedCampaignId(e.target.value)}
                className="bg-transparent font-medium text-slate-900 focus:outline-none cursor-pointer max-w-[200px] truncate"
              >
                {companyCampaigns.map((camp) => (
                  <option key={camp.id} value={camp.id}>
                    {camp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: PRODUCT / CAMPAIGN INPUT */}
      <ProductCampaignSection
        initialInfo={productInfo}
        companyProducts={companyProducts}
        company={currentCompany}
        onSave={(updated) => {
          setProductInfo(updated);
          onShowToast('Đã lưu thông tin sản phẩm', 'Dữ liệu đã được nạp vào AI writing context.', 'success');
        }}
      />

      {/* SECTION 2 & 3: MESSAGE TEMPLATE + AI PERSONALIZATION SETTINGS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Message Template (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-rose-100/60 pb-3 mb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-rose-500" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  KỊCH BẢN LIÊN HỆ (MESSAGE TEMPLATE)
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">Khung tin nhắn chuẩn của nhãn hàng</span>
            </div>

            <div className="relative">
              <textarea
                ref={textareaRef}
                rows={7}
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                placeholder="Nhập nội dung tin nhắn mẫu... Ví dụ: Chào bạn, mình là Xuân Huyền bên [Company]. Hiện bên mình đang triển khai [Product]..."
                className="w-full bg-slate-50/70 border border-rose-100 rounded-xl p-3.5 text-xs text-slate-800 leading-relaxed font-sans focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400 resize-y"
              />
            </div>

            {/* Variable Insertion Pills */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 mr-1 flex items-center gap-1">
                <span>Chèn biến:</span>
              </span>
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => handleInsertVariable(v.key)}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-mono font-medium border border-rose-200/80 transition-all flex items-center gap-1 active:scale-95"
                  title={`Ví dụ: ${v.example}`}
                >
                  <span>+</span>
                  <span>{v.key}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-rose-100/60 flex items-center justify-between text-[11px] text-slate-400">
            <span>💡 Mẹo: Nhấn nút biến ở trên để chèn trực tiếp vào vị trí con trỏ.</span>
            <button
              type="button"
              onClick={() => setTemplate(DEFAULT_OUTREACH_TEMPLATE)}
              className="text-rose-600 hover:text-rose-700 font-semibold"
            >
              Đặt lại mẫu mặc định
            </button>
          </div>
        </div>

        {/* Right: AI Personalization Settings (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-rose-100/60 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                CÁ NHÂN HÓA BẰNG AI
              </h3>
            </div>
            {/* Toggle ON / OFF */}
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={(e) => setAiEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600" />
              <span className="ml-2 text-xs font-bold text-slate-800">
                {aiEnabled ? 'BẬT (ON)' : 'TẮT (OFF)'}
              </span>
            </label>
          </div>

          {/* Personalization Level */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1.5">
              Mức độ cá nhân hóa:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['Thấp', 'Vừa', 'Cao'] as PersonalizationLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  disabled={!aiEnabled}
                  onClick={() => setPersonalizationLevel(lvl)}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border ${
                    personalizationLevel === lvl && aiEnabled
                      ? 'bg-rose-50 text-rose-700 border-rose-300 shadow-xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  } ${!aiEnabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <p className="text-[11px] text-slate-500 mt-2 leading-relaxed bg-rose-50/20 p-2 rounded-lg border border-rose-100/60">
              {personalizationLevel === 'Thấp' &&
                'Thấp: Giữ chuẩn 100% câu chữ của mẫu, chỉ tinh chỉnh lời chào lịch sự và xưng hô.'}
              {personalizationLevel === 'Vừa' &&
                'Vừa (Khuyên dùng): Giữ trọn ý chính, thêm hook khen phong cách video gần đây và lịch sử hợp tác.'}
              {personalizationLevel === 'Cao' &&
                'Cao: Tinh chỉnh mở đầu và lý do chọn KOC theo Bio, USP sản phẩm và chỉ số chuyên sâu.'}
            </p>
          </div>

          {/* Toggle Đưa thông tin hoa hồng vào tin nhắn */}
          <div className="pt-3 border-t border-rose-100/60">
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-rose-500" />
                  Đưa thông tin hoa hồng vào tin nhắn
                </span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  {isCompensationConfigured
                    ? includeCompensation
                      ? productInfo.tiktokOrganicCommissionRate !== undefined && productInfo.tiktokAdsCommissionRate !== undefined
                        ? `AI viết: "Hoa hồng tự nhiên ${productInfo.tiktokOrganicCommissionRate}% và hoa hồng quảng cáo ${productInfo.tiktokAdsCommissionRate}%" (không tự cộng dồn)`
                        : 'AI sẽ tự động lồng ghép quyền lợi hợp tác vào nội dung'
                      : 'Đang tắt — AI sẽ không nhắc đến hoa hồng / phí booking trong tin nhắn'
                    : 'Chưa cấu hình hoa hồng — AI sẽ không tự tạo hoặc đoán số liệu.'}
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={includeCompensation && isCompensationConfigured}
                  disabled={!isCompensationConfigured}
                  onChange={(e) => setIncludeCompensation(e.target.checked)}
                  className="sr-only peer"
                />
                <div
                  className={`w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all ${
                    isCompensationConfigured ? 'peer-checked:bg-emerald-600' : 'opacity-40 cursor-not-allowed'
                  }`}
                />
              </label>
            </div>
          </div>

          {/* Follow-up Setting */}
          <div>
            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-rose-500" />
              <span>Thiết lập Follow-up mặc định:</span>
            </label>
            <div className="grid grid-cols-4 gap-1.5 text-xs">
              {['1 ngày', '3 ngày', '5 ngày', '7 ngày'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setFollowUpOption(opt)}
                  className={`py-1.5 px-2 rounded-lg font-semibold text-center transition-all border ${
                    followUpOption === opt
                      ? 'bg-purple-50 text-purple-700 border-purple-300'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">
              Nếu KOC chưa phản hồi sau mốc này, hàng đợi sẽ tự động gắn thẻ "Cần Follow-up".
            </span>
          </div>

          {/* AI Safety / Integrity Notice */}
          <div className="p-2.5 rounded-xl bg-purple-50/60 border border-purple-100 text-[11px] text-purple-900 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <span>
              <strong>Cam kết nhất quán:</strong> AI luôn bảo toàn thông điệp cốt lõi từ kịch bản bạn nhập, không bịa đặt ưu đãi hoặc quyền lợi ngoài brief.
            </span>
          </div>
        </div>
      </div>

      {/* SECTION 4: MESSAGE PREVIEW (Original vs AI Personalized) */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/60 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-rose-500" />
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              MESSAGE PREVIEW (SO SÁNH TIN NHẮN)
            </h3>
          </div>

          {/* Creator Dropdown Selector */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Xem trước với KOC:</span>
            <select
              value={previewCreatorId}
              onChange={(e) => {
                setPreviewCreatorId(e.target.value);
                setIsEditingAiMessage(false);
                setPreviewApproved(false);
              }}
              className="bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1 font-bold text-slate-900 focus:outline-none"
            >
              {previewCreatorList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} (@{c.username}) - {c.category || c.niche}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Context Badge: Data used by AI */}
        <div className="mb-4 p-3 bg-gradient-to-r from-rose-50/70 via-pink-50/50 to-purple-50/50 rounded-xl border border-rose-200/80 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-rose-500" />
            Dữ liệu AI tham chiếu:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white rounded-lg border border-rose-200/80 font-medium text-slate-800 shadow-2xs">
              <span className="text-slate-400 text-[11px]">Sản phẩm:</span> {productInfo.productName}
            </span>
            {productInfo.productPrice && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white rounded-lg border border-rose-200/80 font-semibold text-slate-900 font-mono shadow-2xs">
                <span className="text-slate-400 text-[11px] font-sans font-normal">Giá:</span> {productInfo.productPrice}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white rounded-lg border border-rose-200/80 font-semibold text-slate-800 shadow-2xs">
              <span className="text-slate-400 text-[11px] font-normal">Hình thức:</span> {productInfo.compensationType || 'Chưa cấu hình'}
            </span>
            {productInfo.commissionRate && productInfo.commissionRate !== '—' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 rounded-lg border border-emerald-200 font-bold text-emerald-700 shadow-2xs">
                <Percent className="w-3 h-3 text-emerald-600" />
                <span className="text-emerald-600/70 text-[11px] font-normal">Hoa hồng:</span> {productInfo.commissionRate}
              </span>
            )}
            {productInfo.bookingFee && productInfo.bookingFee !== '—' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 rounded-lg border border-indigo-200 font-bold text-indigo-700 font-mono shadow-2xs">
                <Coins className="w-3 h-3 text-indigo-600" />
                <span className="text-indigo-600/70 text-[11px] font-sans font-normal">Booking Fee:</span> {productInfo.bookingFee}
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white rounded-lg border border-rose-200/80 font-medium text-slate-800 shadow-2xs">
              <span className="text-slate-400 text-[11px]">Kênh:</span>
              <span className="font-semibold text-rose-600">{previewPreferredChannel}</span>
            </span>
          </div>
        </div>

        {/* Comparison Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Box 1: Tin Nhắn Gốc */}
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  TIN NHẮN GỐC (ĐÃ CHÈN BIẾN)
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-700 font-medium">
                  Template chuẩn
                </span>
              </div>
              <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed font-sans bg-white p-3 rounded-lg border border-slate-200/60">
                {originalPreviewMessage}
              </p>
            </div>

            <div className="mt-3 pt-2 text-[10px] text-slate-400">
              Điền tự động: Creator: {previewCreator?.fullName} | SP: {productInfo.productName}
            </div>
          </div>

          {/* Box 2: Tin Nhắn Sau Khi AI Cá Nhân Hóa */}
          <div className="p-4 rounded-xl bg-gradient-to-br from-rose-50/50 to-pink-50/50 border border-rose-200 flex flex-col justify-between relative shadow-2xs">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                  TIN NHẮN SAU KHI AI CÁ NHÂN HÓA
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold border border-rose-200">
                  Mức {personalizationLevel}
                </span>
              </div>

              {isEditingAiMessage ? (
                <textarea
                  rows={6}
                  value={customAiMessage}
                  onChange={(e) => setCustomAiMessage(e.target.value)}
                  className="w-full bg-white border border-rose-300 rounded-lg p-3 text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
              ) : (
                <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed font-medium bg-white/90 p-3 rounded-lg border border-rose-100 shadow-2xs">
                  {currentDisplayedAiMessage}
                </p>
              )}
            </div>

            {/* Preview Action Buttons */}
            <div className="mt-4 pt-3 border-t border-rose-200/60 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRegenerate}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-700 text-xs font-semibold border border-rose-200 shadow-2xs transition-all active:scale-95"
                >
                  <RotateCcw className="w-3 h-3 text-rose-500" />
                  <span>Regenerate</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (isEditingAiMessage) {
                      setIsEditingAiMessage(false);
                    } else {
                      setCustomAiMessage(currentDisplayedAiMessage);
                      setIsEditingAiMessage(true);
                    }
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-700 text-xs font-semibold border border-rose-200 shadow-2xs transition-all active:scale-95"
                >
                  <Edit3 className="w-3 h-3 text-purple-500" />
                  <span>{isEditingAiMessage ? 'Xong sửa' : 'Edit'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleApprovePreview}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-xs ${
                  previewApproved
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gradient-to-r from-rose-500 to-pink-600 text-white hover:from-rose-600 hover:to-pink-700'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{previewApproved ? 'Đã duyệt mẫu này' : 'Approve'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 5: GENERATE FOR CREATORS (Tạo tin nhắn hàng loạt) */}
      <div className="bg-white rounded-2xl border border-rose-100/80 p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100/60 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-rose-500" />
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                CHỌN CREATOR ĐỂ TẠO TIN NHẮN HÀNG LOẠT
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Chỉ định các KOC đủ tiêu chuẩn để hệ thống tự động sinh tin nhắn và chuyển sang Hàng đợi
              </p>
            </div>
          </div>

          {/* Selection Mode Switcher */}
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleSelectAllQualified}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all border ${
                selectionMode === 'all_qualified'
                  ? 'bg-rose-50 text-rose-700 border-rose-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Tất cả Qualified ({qualifiedCreators.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectionMode('manual')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all border ${
                selectionMode === 'manual'
                  ? 'bg-rose-50 text-rose-700 border-rose-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Chọn thủ công ({selectedCreatorIds.length})
            </button>
          </div>
        </div>

        {/* Creator Checklist if manual */}
        {selectionMode === 'manual' && (
          <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto p-1">
            {previewCreatorList.map((c) => {
              const isChecked = selectedCreatorIds.includes(c.id);
              return (
                <div
                  key={c.id}
                  onClick={() => handleToggleCreator(c.id)}
                  className={`flex items-center gap-2.5 p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                    isChecked
                      ? 'bg-rose-50/50 border-rose-300 shadow-2xs'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => {}}
                    className="rounded text-rose-600 border-slate-300"
                  />
                  <img src={c.avatar || undefined} alt={c.fullName} className="w-6 h-6 rounded-full object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900 truncate">{c.fullName}</div>
                    <div className="text-[10px] text-slate-400 font-mono truncate">@{c.username}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Final Generation Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-gradient-to-r from-rose-50/80 via-pink-50/80 to-purple-50/80 border border-rose-200">
          <div>
            <div className="text-xs font-bold text-slate-900">
              Sẵn sàng tạo tin nhắn cá nhân hóa cho{' '}
              <span className="text-rose-600 font-extrabold text-sm">
                {selectionMode === 'all_qualified'
                  ? qualifiedCreators.length
                  : selectedCreatorIds.length}{' '}
                Creator
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Sau khi tạo, tin nhắn sẽ được đưa vào <strong>Outreach Queue</strong> ở trạng thái{' '}
              <strong>"Đã tạo"</strong> để bạn kiểm tra (Human Review) trước khi gửi.
            </p>
          </div>

          <button
            type="button"
            onClick={handleStartGeneration}
            disabled={
              isGenerating ||
              (selectionMode === 'all_qualified'
                ? qualifiedCreators.length === 0
                : selectedCreatorIds.length === 0)
            }
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 hover:from-rose-600 hover:to-pink-700 transition-all shadow-md shadow-rose-300/50 active:scale-98 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              Tạo tin nhắn cho{' '}
              {selectionMode === 'all_qualified'
                ? qualifiedCreators.length
                : selectedCreatorIds.length}{' '}
              Creator
            </span>
            <ArrowRight className="w-4 h-4 ml-1" />
          </button>
        </div>
      </div>

      {/* Mock Progress Modal */}
      {isGenerating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in-50">
          <div className="bg-white rounded-2xl border border-rose-100 shadow-2xl p-6 w-full max-w-md text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto animate-bounce">
              <Sparkles className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900">Generating personalized messages...</h3>
              <p className="text-xs text-slate-500 mt-1">
                AI đang trích xuất dữ liệu creator và cá nhân hóa theo kịch bản...
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
              <div
                className="bg-gradient-to-r from-rose-500 to-pink-500 h-full transition-all duration-200 rounded-full"
                style={{
                  width: `${totalToGenerate > 0 ? (progressCount / totalToGenerate) * 100 : 0}%`
                }}
              />
            </div>

            <div className="text-xs font-mono font-bold text-rose-700">
              {progressCount} / {totalToGenerate} completed
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
