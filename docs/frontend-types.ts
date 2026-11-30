export type Role = 'ADMIN' | 'STAFF' | 'CLIENT';
export type QuoteStatus = 'PENDING' | 'QUOTED' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'EXPIRED';
export type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export interface ApiResponse<T> { success: boolean; message: string; data: T }
export interface ApiError { success: false; message: string; errors?: Array<{ field?: string; message: string }> }
export interface Pagination { page: number; limit: number; total: number; totalPages: number }
export interface User { _id: string; firstName: string; lastName: string; email: string; role: Role; active: boolean; phone?: string }
export interface Category { _id: string; name: string; slug: string; description?: string; image?: string; active: boolean }
export interface Machine { _id: string; code: string; name: string; categoryId: string | Category; brand: string; model: string; dailyRate: number; currency: 'PEN'; images: string[]; active: boolean; operationalStatus: string }
export interface Quote { _id: string; code: string; status: QuoteStatus; machineId: string | Machine; startDate: string; endDate: string; estimatedTotal: number; finalTotal?: number; validUntil?: string }
export interface Reservation { _id: string; code: string; status: ReservationStatus; machineId: string | Machine; startDate: string; endDate: string; total: number }
export interface Maintenance { _id: string; code: string; status: MaintenanceStatus; machineId: string | Machine; startDate: string; endDate: string; cost: number }
export interface MediaAsset { id: string; url: string; publicId: string; format: string; width?: number; height?: number; bytes?: number }
export interface AuditLog { _id: string; actorRole: Role; action: string; resourceType: string; resourceId?: string; description: string; createdAt: string }
export interface Dashboard { machines: Record<string, number>; quotes: Record<string, number>; reservations: Record<string, number>; maintenances: Record<string, number>; monthly?: Array<Record<string, string | number>>; finance?: Record<string, unknown> }
export interface Report { [key: string]: unknown }
export interface AuthResponse { accessToken: string; tokenType: 'Bearer'; expiresIn: string | number; user: User }
