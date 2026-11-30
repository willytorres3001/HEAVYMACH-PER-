export type Role = "ADMIN" | "STAFF" | "CLIENT"
export interface Entity { _id: string; createdAt: string; updatedAt: string }
export interface User extends Entity { firstName: string; lastName: string; email: string; phone?: string; role: Role; active: boolean }
export type ProfileDTO = Pick<User, "firstName" | "lastName" | "email" | "phone">
export type RegisterDTO = ProfileDTO & { password: string }
export type CreateUserDTO = RegisterDTO & { role: "STAFF" }
export type MachineStatus = "OPERATIONAL" | "MAINTENANCE" | "OUT_OF_SERVICE"
export interface Machine extends Entity, CreateMachineDTO { active: boolean }
export interface CreateMachineDTO {
  code: string; name: string; categoryId: string; brand: string; model: string; serialNumber: string
  year: number; powerHP: number; operatingWeight: number; hourMeter: number; dailyRate: number
  location: string; description: string; images: string[]; operationalStatus: MachineStatus
}
export type UpdateMachineDTO = Partial<CreateMachineDTO>
export interface Category extends Entity { name: string; description: string; image?: string; active: boolean; machineCount?: number }
export type QuoteStatus = "PENDING" | "QUOTED" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "EXPIRED"
export interface CreateQuoteDTO {
  machineId: string; startDate: string; endDate: string; projectLocation: string; workType: string
  dailyHours: number; includeOperator: boolean; includeTransport: boolean; observations?: string
}
export interface RespondQuoteDTO { finalTotal: number; staffObservations: string; validUntil: string }
export interface Quote extends Entity, CreateQuoteDTO, Partial<RespondQuoteDTO> {
  code: string; userId: string; estimatedTotal: number; status: QuoteStatus
}
export type ReservationStatus = "PENDING" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"
export interface Reservation extends Entity {
  code: string; quoteId: string; userId: string; machineId: string; startDate: string; endDate: string
  total: number; status: ReservationStatus; cancellationRequestedAt?: string
}
export type MaintenanceStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"
export interface CreateMaintenanceDTO {
  machineId: string; type: "PREVENTIVE" | "CORRECTIVE"; startDate: string; endDate: string
  description: string; cost: number; status: MaintenanceStatus
}
export type UpdateMaintenanceDTO = Partial<CreateMaintenanceDTO>
export interface Maintenance extends Entity, CreateMaintenanceDTO {}
export interface AuditLog extends Entity { userId: string; userName?: string; action: string; resource: string; resourceId: string }
export interface Settings { companyName: string; email: string; phone: string; address: string }
export interface Pagination { page: number; limit: number; total: number; totalPages: number }
export interface ApiResponse<T> { success: boolean; message: string; data: T; pagination?: Pagination }
export interface ApiError { success: false; message: string; errors?: Record<string, string[]> }
export interface Stats { indicators: { label: string; value: number; currency?: boolean }[]; series?: { label: string; value: number }[]; activity?: { label: string; detail: string }[] }
export type Query = Record<string, string | string[] | undefined>
