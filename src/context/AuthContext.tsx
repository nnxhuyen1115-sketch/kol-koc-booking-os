import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserAccount, AccessRequest, UserRole, AccountStatus, PermissionModule } from '../types';

interface AuthContextType {
  currentUser: UserAccount;
  allUsers: UserAccount[];
  accessRequests: AccessRequest[];
  pendingRequestsCount: number;
  isOwner: boolean;
  isAdmin: boolean;
  isApproved: boolean;
  isPending: boolean;
  isRejected: boolean;
  isSuspended: boolean;
  hasPermission: (module: PermissionModule) => boolean;
  switchUser: (userId: string) => void;
  simulateGoogleLogin: (name: string, email: string, workspaceName?: string) => UserAccount;
  inviteUser: (name: string, email: string, workspaceName?: string) => UserAccount;
  approveAccessRequest: (
    requestId: string,
    role: UserRole,
    permissions: Record<PermissionModule, boolean>,
    note?: string
  ) => void;
  rejectAccessRequest: (requestId: string, reason?: string) => void;
  suspendUser: (userId: string) => void;
  unsuspendUser: (userId: string) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  updateUserPermissions: (userId: string, permissions: Record<PermissionModule, boolean>) => void;
  removeUser: (userId: string) => void;
  resetToOwner: () => void;
  logout: () => void;
}

export const ALL_PERMISSION_MODULES: { id: PermissionModule; label: string; description: string }[] = [
  { id: 'creators', label: 'Creators', description: 'Quản lý hồ sơ KOC/KOL, thông tin liên hệ, GMV' },
  { id: 'campaigns', label: 'Campaigns', description: 'Tạo và cấu hình chiến dịch, ngân sách' },
  { id: 'outreach', label: 'Outreach', description: 'Gửi tin nhắn, kịch bản mẫu và kết nối Zalo/TikTok' },
  { id: 'kanban', label: 'Kanban Pipeline', description: 'Theo dõi tiến độ từ tiếp cận đến Air clip' },
  { id: 'analytics', label: 'Analytics', description: 'Xem biểu đồ doanh thu, GMV và ROI' },
  { id: 'data-hub', label: 'Data Hub', description: 'Import file Excel/CSV, mapping cột và đồng bộ Sheet' },
  { id: 'companies', label: 'Companies', description: 'Quản lý thương hiệu con và nhãn hàng' },
  { id: 'products', label: 'Products', description: 'Danh mục sản phẩm trải nghiệm và mẫu gửi' },
  { id: 'agents', label: 'AI Agents', description: 'Vận hành các trợ lý AI tự động hóa booking' },
  { id: 'settings', label: 'Settings', description: 'Cài đặt workspace, phân quyền và kết nối kênh' },
  { id: 'booking-operations', label: 'Booking Operations', description: 'Theo dõi hợp tác và đồng bộ Google Sheet' }
];

export const DEFAULT_PERMISSIONS: Record<UserRole, Record<PermissionModule, boolean>> = {
  OWNER: {
    creators: true,
    campaigns: true,
    outreach: true,
    kanban: true,
    analytics: true,
    'data-hub': true,
    companies: true,
    products: true,
    agents: true,
    settings: true,
    'booking-operations': true
  },
  ADMIN: {
    creators: true,
    campaigns: true,
    outreach: true,
    kanban: true,
    analytics: true,
    'data-hub': true,
    companies: true,
    products: true,
    agents: true,
    settings: true,
    'booking-operations': true
  },
  MEMBER: {
    creators: true,
    campaigns: true,
    outreach: true,
    kanban: true,
    analytics: false,
    'data-hub': false,
    companies: false,
    products: true,
    agents: false,
    settings: false,
    'booking-operations': true
  },
  VIEWER: {
    creators: false,
    campaigns: false,
    outreach: false,
    kanban: false,
    analytics: false,
    'data-hub': false,
    companies: false,
    products: false,
    agents: false,
    settings: false,
    'booking-operations': false
  }
};

const INITIAL_USERS: UserAccount[] = [
  {
    id: 'user-xuan-huyen',
    name: 'Xuân Huyền',
    email: 'nnxhuyen1115@gmail.com',
    initials: 'XH',
    role: 'OWNER',
    status: 'APPROVED',
    title: 'System Owner & Head of KOL/KOC',
    workspaceMembership: 'SAKOS',
    requestedAt: '01/08/2026 08:00',
    approvedAt: '01/08/2026 08:00',
    approvedBy: 'Hệ thống (Owner Gốc)',
    lastActive: 'Vừa xong',
    isOwner: true,
    permissions: { ...DEFAULT_PERMISSIONS.OWNER },
  },
  {
    id: 'user-minh-thu',
    name: 'Minh Thư',
    email: 'minhthu.sakos@gmail.com',
    initials: 'MT',
    role: 'ADMIN',
    status: 'APPROVED',
    title: 'Senior Booking Lead',
    workspaceMembership: 'SAKOS',
    requestedAt: '05/08/2026 09:15',
    approvedAt: '05/08/2026 09:30',
    approvedBy: 'Xuân Huyền',
    lastActive: '10 phút trước',
    isOwner: false,
    permissions: { ...DEFAULT_PERMISSIONS.ADMIN },
  },
  {
    id: 'user-nguyen-van-a',
    name: 'Nguyễn Văn A',
    email: 'vana.sakos@gmail.com',
    initials: 'VA',
    role: 'MEMBER',
    status: 'APPROVED',
    title: 'KOC Booking Executive',
    workspaceMembership: 'SAKOS',
    requestedAt: '24/09/2026 09:34',
    approvedAt: '24/09/2026 09:45',
    approvedBy: 'Xuân Huyền',
    lastActive: '30 phút trước',
    isOwner: false,
    permissions: { ...DEFAULT_PERMISSIONS.MEMBER },
  },
  {
    id: 'user-lan-anh',
    name: 'Lan Anh',
    email: 'lananh.sakos@gmail.com',
    initials: 'LA',
    role: 'VIEWER',
    status: 'APPROVED',
    title: 'Brand Marketing Intern',
    workspaceMembership: 'SAKOS',
    requestedAt: '12/09/2026 14:20',
    approvedAt: '12/09/2026 15:00',
    approvedBy: 'Xuân Huyền',
    lastActive: '2 giờ trước',
    isOwner: false,
    permissions: { ...DEFAULT_PERMISSIONS.VIEWER },
  },
  {
    id: 'user-quang-huy',
    name: 'Đỗ Quang Huy',
    email: 'huy.dq@brandbooking.vn',
    initials: 'QH',
    role: null,
    status: 'PENDING',
    title: 'Nhân sự mới (Chờ duyệt)',
    workspaceMembership: 'SAKOS',
    requestedAt: '24/09/2026 09:34',
    lastActive: 'Vừa xong',
    isOwner: false,
    permissions: { ...DEFAULT_PERMISSIONS.VIEWER },
  },
  {
    id: 'user-hoang-long',
    name: 'Hoàng Long',
    email: 'hoanglong.growth@agency.vn',
    initials: 'HL',
    role: null,
    status: 'REJECTED',
    title: 'External Freelancer',
    workspaceMembership: 'SAKOS',
    requestedAt: '22/09/2026 14:10',
    rejectionReason: 'Tài khoản chưa thuộc danh sách nhân sự chính thức của thương hiệu.',
    lastActive: '2 ngày trước',
    isOwner: false,
    permissions: { ...DEFAULT_PERMISSIONS.VIEWER },
  },
  {
    id: 'user-thi-bich',
    name: 'Phạm Thị Bích',
    email: 'bich.pham@travelgear.co',
    initials: 'TB',
    role: 'MEMBER',
    status: 'SUSPENDED',
    title: 'Booking Staff (Đã tạm dừng)',
    workspaceMembership: 'SAKOS',
    requestedAt: '15/08/2026 10:00',
    approvedAt: '15/08/2026 10:30',
    approvedBy: 'Xuân Huyền',
    lastActive: '5 ngày trước',
    isOwner: false,
    permissions: { ...DEFAULT_PERMISSIONS.MEMBER },
  },
];

const INITIAL_REQUESTS: AccessRequest[] = [
  {
    id: 'req-quang-huy',
    userId: 'user-quang-huy',
    userName: 'Đỗ Quang Huy',
    email: 'huy.dq@brandbooking.vn',
    initials: 'QH',
    workspaceName: 'SAKOS',
    requestedAt: '24/09/2026 09:34',
    status: 'PENDING',
  },
  {
    id: 'req-nguyen-van-a',
    userId: 'user-nguyen-van-a',
    userName: 'Nguyễn Văn A',
    email: 'vana.sakos@gmail.com',
    initials: 'VA',
    workspaceName: 'SAKOS',
    requestedAt: '24/09/2026 09:34',
    status: 'APPROVED',
    reviewedAt: '24/09/2026 09:45',
    reviewedBy: 'Xuân Huyền',
    roleGranted: 'MEMBER',
  },
  {
    id: 'req-hoang-long',
    userId: 'user-hoang-long',
    userName: 'Hoàng Long',
    email: 'hoanglong.growth@agency.vn',
    initials: 'HL',
    workspaceName: 'SAKOS',
    requestedAt: '22/09/2026 14:10',
    status: 'REJECTED',
    reviewedAt: '22/09/2026 15:00',
    reviewedBy: 'Xuân Huyền',
    note: 'Chưa xác thực hợp đồng lao động',
  },
];

const STORAGE_KEY_USERS = 'kol_booking_users_v2';
const STORAGE_KEY_REQUESTS = 'kol_booking_requests_v2';
const STORAGE_KEY_ACTIVE_USER_ID = 'kol_booking_active_user_id_v2';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<UserAccount[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_USERS);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error('Failed to load users from localStorage', e);
    }
    return INITIAL_USERS;
  });

  const [requests, setRequests] = useState<AccessRequest[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_REQUESTS);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.error('Failed to load requests from localStorage', e);
    }
    return INITIAL_REQUESTS;
  });

  const [currentUserId, setCurrentUserId] = useState<string>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ACTIVE_USER_ID);
      if (stored && INITIAL_USERS.some(u => u.id === stored)) {
        return stored;
      }
    } catch (e) {
      console.error('Failed to load active user from localStorage', e);
    }
    return 'user-xuan-huyen'; // Default is Owner: Xuân Huyền
  });

  // Save changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_USERS, JSON.stringify(users));
    } catch (e) {
      console.error('Failed to save users to localStorage', e);
    }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_REQUESTS, JSON.stringify(requests));
    } catch (e) {
      console.error('Failed to save requests to localStorage', e);
    }
  }, [requests]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_USER_ID, currentUserId);
    } catch (e) {
      console.error('Failed to save active user id to localStorage', e);
    }
  }, [currentUserId]);

  const currentUser = users.find(u => u.id === currentUserId) || users[0];

  const isOwner = currentUser.email === 'nnxhuyen1115@gmail.com' || currentUser.role === 'OWNER' || currentUser.isOwner === true;
  const isAdmin = isOwner || currentUser.role === 'ADMIN';
  const isApproved = currentUser.status === 'APPROVED';
  const isPending = currentUser.status === 'PENDING';
  const isRejected = currentUser.status === 'REJECTED';
  const isSuspended = currentUser.status === 'SUSPENDED';

  const pendingRequestsCount = requests.filter(r => r.status === 'PENDING').length;

  const hasPermission = (module: PermissionModule): boolean => {
    if (!isApproved) return false;
    if (isOwner) return true;
    if (currentUser.role === 'ADMIN') {
      // Admin has full operational access except modifying owner
      return true;
    }
    if (currentUser.role === 'VIEWER') {
      return false; // Viewer can only read, no editing/importing
    }
    return !!currentUser.permissions?.[module];
  };

  const switchUser = (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (target) {
      setCurrentUserId(userId);
    }
  };

  const simulateGoogleLogin = (name: string, email: string, workspaceName: string = 'SAKOS'): UserAccount => {
    // Check if account already exists
    const existing = users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      setCurrentUserId(existing.id);
      return existing;
    }

    const words = name.trim().split(/\s+/);
    const initials = words.length >= 2 
      ? (words[0][0] + words[words.length - 1][0]).toUpperCase()
      : name.slice(0, 2).toUpperCase();

    const newUserId = `user-${Date.now()}`;
    const nowStr = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const newUser: UserAccount = {
      id: newUserId,
      name,
      email,
      initials,
      role: null, // Null role until approved
      status: 'PENDING',
      title: 'Thành viên mới (Chờ duyệt)',
      workspaceMembership: workspaceName,
      requestedAt: nowStr,
      lastActive: 'Vừa xong',
      isOwner: false,
      permissions: { ...DEFAULT_PERMISSIONS.VIEWER },
    };

    const newRequest: AccessRequest = {
      id: `req-${Date.now()}`,
      userId: newUserId,
      userName: name,
      email,
      initials,
      workspaceName,
      requestedAt: nowStr,
      status: 'PENDING',
    };

    setUsers(prev => [newUser, ...prev]);
    setRequests(prev => [newRequest, ...prev]);
    setCurrentUserId(newUserId);
    return newUser;
  };

  const inviteUser = (name: string, email: string, workspaceName: string = 'SAKOS') => {
    // Use the same pending-access flow as Google sign-in, but keep the owner
    // signed in while the invitee waits for approval.
    const invited = simulateGoogleLogin(name, email, workspaceName);
    setCurrentUserId('user-xuan-huyen');
    return invited;
  };

  const approveAccessRequest = (
    requestId: string,
    role: UserRole,
    permissions: Record<PermissionModule, boolean>,
    note?: string
  ) => {
    const nowStr = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    let targetUserId = '';

    setRequests(prev =>
      prev.map(r => {
        if (r.id === requestId) {
          targetUserId = r.userId;
          return {
            ...r,
            status: 'APPROVED',
            reviewedAt: nowStr,
            reviewedBy: 'Xuân Huyền',
            roleGranted: role,
            note: note || r.note,
          };
        }
        return r;
      })
    );

    if (targetUserId) {
      setUsers(prev =>
        prev.map(u => {
          if (u.id === targetUserId) {
            return {
              ...u,
              status: 'APPROVED',
              role,
              approvedAt: nowStr,
              approvedBy: 'Xuân Huyền',
              permissions,
              title: role === 'OWNER' ? 'System Owner' : role === 'ADMIN' ? 'Booking Admin' : role === 'MEMBER' ? 'Booking Specialist' : 'Viewer',
              isOwner: role === 'OWNER',
            };
          }
          return u;
        })
      );
    }
  };

  const rejectAccessRequest = (requestId: string, reason?: string) => {
    const nowStr = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    let targetUserId = '';

    setRequests(prev =>
      prev.map(r => {
        if (r.id === requestId) {
          targetUserId = r.userId;
          return {
            ...r,
            status: 'REJECTED',
            reviewedAt: nowStr,
            reviewedBy: 'Xuân Huyền',
            note: reason || 'Yêu cầu chưa được phê duyệt',
          };
        }
        return r;
      })
    );

    if (targetUserId) {
      setUsers(prev =>
        prev.map(u => {
          if (u.id === targetUserId) {
            return {
              ...u,
              status: 'REJECTED',
              rejectionReason: reason || 'Yêu cầu truy cập của bạn chưa được phê duyệt bởi Quản trị viên (Xuân Huyền).',
            };
          }
          return u;
        })
      );
    }
  };

  const suspendUser = (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;
    if (target.isOwner || target.email === 'nnxhuyen1115@gmail.com') {
      alert('Không thể tạm khóa Chủ sở hữu hệ thống (Owner)!');
      return;
    }

    setUsers(prev =>
      prev.map(u => (u.id === userId ? { ...u, status: 'SUSPENDED' } : u))
    );
  };

  const unsuspendUser = (userId: string) => {
    setUsers(prev =>
      prev.map(u => (u.id === userId ? { ...u, status: 'APPROVED' } : u))
    );
  };

  const updateUserRole = (userId: string, role: UserRole) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;
    if (target.isOwner && role !== 'OWNER') {
      alert('Không thể hạ quyền Chủ sở hữu hệ thống (Owner)!');
      return;
    }

    setUsers(prev =>
      prev.map(u =>
        u.id === userId
          ? {
              ...u,
              role,
              permissions: { ...DEFAULT_PERMISSIONS[role] },
            }
          : u
      )
    );
  };

  const updateUserPermissions = (userId: string, permissions: Record<PermissionModule, boolean>) => {
    setUsers(prev =>
      prev.map(u => (u.id === userId ? { ...u, permissions: { ...permissions } } : u))
    );
  };

  const removeUser = (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;
    if (target.isOwner || target.email === 'nnxhuyen1115@gmail.com') {
      alert('Không thể xóa quyền truy cập của Chủ sở hữu hệ thống (Owner)!');
      return;
    }

    setUsers(prev => prev.filter(u => u.id !== userId));
    setRequests(prev => prev.filter(r => r.userId !== userId));

    if (currentUserId === userId) {
      setCurrentUserId('user-xuan-huyen');
    }
  };

  const resetToOwner = () => {
    setCurrentUserId('user-xuan-huyen');
  };

  const logout = () => {
    // Switch to pending user to showcase blocked view or reset
    setCurrentUserId('user-xuan-huyen');
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        allUsers: users,
        accessRequests: requests,
        pendingRequestsCount,
        isOwner,
        isAdmin,
        isApproved,
        isPending,
        isRejected,
        isSuspended,
        hasPermission,
        switchUser,
        simulateGoogleLogin,
        inviteUser,
        approveAccessRequest,
        rejectAccessRequest,
        suspendUser,
        unsuspendUser,
        updateUserRole,
        updateUserPermissions,
        removeUser,
        resetToOwner,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
