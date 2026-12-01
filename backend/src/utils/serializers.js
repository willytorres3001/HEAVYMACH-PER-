import { centsToSoles } from './money.js';
import { formatBusinessDate } from './dates.js';
export function serializeUser(user) {
  const value = user?.toObject ? user.toObject() : { ...user };
  for (const key of ['password', '__v', 'passwordChangedAt', 'googleSubject']) delete value[key];
  return value;
}
export function serializeAuthenticatedUser(user) {
  const source = user?.toObject ? user.toObject() : user;
  const result = {};
  for (const key of ['_id', 'firstName', 'lastName', 'email', 'phone', 'role', 'active', 'createdAt', 'updatedAt']) {
    if (source?.[key] !== undefined) result[key] = source[key];
  }
  return result;
}
export function serializeUserProfile(user) {
  const source = user?.toObject ? user.toObject() : user;
  const result = {};
  for (const key of ['_id', 'firstName', 'lastName', 'email', 'phone', 'role', 'active', 'companyName', 'documentType', 'documentNumber', 'lastLogin', 'createdAt', 'updatedAt']) {
    if (source?.[key] !== undefined) result[key] = source[key];
  }
  return result;
}
export function serializeCategory(category) {
  const value = category?.toObject ? category.toObject() : { ...category };
  delete value.__v;
  return value;
}
export function serializeMachine(machine, { internal = false } = {}) {
  const value = machine?.toObject ? machine.toObject() : { ...machine };
  delete value.__v;
  value.dailyRate = centsToSoles(value.dailyRateCents);
  delete value.dailyRateCents;
  if (!internal) {
    delete value.serialNumber;
    delete value.hourMeter;
    delete value.active;
    delete value.createdBy;
    delete value.updatedBy;
  }
  return value;
}
export function serializeMoneyFields(document, mapping) {
  const value = document?.toObject ? document.toObject() : { ...document };
  for (const [source, target] of Object.entries(mapping)) {
    if (value[source] !== undefined && value[source] !== null) value[target] = centsToSoles(value[source]);
    delete value[source];
  }
  delete value.__v;
  return value;
}

const plain = (document) => document?.toObject ? document.toObject() : { ...document };
const referenceId = (value) => value && typeof value === 'object' ? value._id : value;
const machineSummary = (value) => value && typeof value === 'object' && value.name ? { _id: value._id, name: value.name, brand: value.brand, model: value.model, code: value.code } : undefined;
const userSummary = (value) => value && typeof value === 'object' && value.firstName ? { _id: value._id, firstName: value.firstName, lastName: value.lastName, email: value.email } : undefined;

const quoteExpiryDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' });

export function serializeQuote(document, { staff = false, effectiveStatus } = {}) {
  const source = plain(document);
  const result = {};
  for (const key of ['_id', 'code', 'startDate', 'endDate', 'projectLocation', 'workType', 'dailyHours', 'includeOperator', 'includeTransport', 'rentalDays', 'currency', 'observations', 'validUntil', 'respondedAt', 'acceptedAt', 'rejectedAt', 'cancelledAt', 'createdAt', 'updatedAt']) if (source[key] !== undefined) result[key] = source[key];
  for (const key of ['startDate', 'endDate']) if (result[key] instanceof Date) result[key] = formatBusinessDate(result[key]);
  if (result.validUntil instanceof Date) result.validUntil = quoteExpiryDate.format(result.validUntil);
  result.userId = referenceId(source.userId); result.machineId = referenceId(source.machineId); result.status = effectiveStatus ?? source.status;
  for (const [field, target] of [['estimatedTotalCents', 'estimatedTotal'], ['finalTotalCents', 'finalTotal'], ['operatorRateCents', 'operatorRate'], ['transportCostCents', 'transportCost']]) {
    if (source[field] != null) result[target] = centsToSoles(source[field]);
  }
  const machine = machineSummary(source.machineId); if (machine) result.machine = machine;
  const customer = userSummary(source.userId); if (customer) result.customer = customer;
  if (staff && source.staffObservations !== undefined) result.staffObservations = source.staffObservations;
  return result;
}

export function serializeReservation(document, { staff = false } = {}) {
  const source = plain(document); const result = {};
  for (const key of ['_id', 'code', 'startDate', 'endDate', 'rentalDays', 'currency', 'status', 'confirmedAt', 'startedAt', 'completedAt', 'cancelledAt', 'cancellationRequestedAt', 'cancellationReason', 'cancellationRequestStatus', 'cancellationResolvedAt', 'observations', 'createdAt', 'updatedAt']) if (source[key] !== undefined) result[key] = source[key];
  for (const key of ['startDate', 'endDate']) if (result[key] instanceof Date) result[key] = formatBusinessDate(result[key]);
  result.quoteId = referenceId(source.quoteId); result.userId = referenceId(source.userId); result.machineId = referenceId(source.machineId);
  if (source.totalCents != null) result.total = centsToSoles(source.totalCents);
  const machine = machineSummary(source.machineId); if (machine) result.machine = machine;
  const customer = staff ? userSummary(source.userId) : undefined; if (customer) result.customer = customer;
  const quote = source.quoteId && typeof source.quoteId === 'object' && source.quoteId.code ? { _id: source.quoteId._id, code: source.quoteId.code, status: source.quoteId.status } : undefined;
  if (quote) result.quote = quote;
  result.cancellationRequests = (source.cancellationRequests || []).map((item) => ({ reason: item.reason, requestedAt: item.requestedAt, status: item.status, resolvedAt: item.resolvedAt }));
  return result;
}

export function serializeMaintenance(document) {
  const source = plain(document); const result = {};
  for (const key of ['_id', 'code', 'type', 'startDate', 'endDate', 'description', 'currency', 'status', 'startedAt', 'completedAt', 'cancelledAt', 'observations', 'createdAt', 'updatedAt']) if (source[key] !== undefined) result[key] = source[key];
  for (const key of ['startDate', 'endDate']) if (result[key] instanceof Date) result[key] = formatBusinessDate(result[key]);
  result.machineId = referenceId(source.machineId); if (source.costCents != null) result.cost = centsToSoles(source.costCents);
  const machine = machineSummary(source.machineId); if (machine) result.machine = machine;
  return result;
}
