export const DEMO_CATEGORIES = [
  ['Excavadoras', 'excavadoras'], ['Retroexcavadoras', 'retroexcavadoras'], ['Cargadores frontales', 'cargadores-frontales'], ['Bulldozers', 'bulldozers'],
  ['Motoniveladoras', 'motoniveladoras'], ['Rodillos compactadores', 'rodillos-compactadores'], ['Grúas', 'gruas'], ['Minicargadores', 'minicargadores'],
];
export const DEMO_USER_IDENTITIES = [
  { email: 'admin.demo@heavymach.test', role: 'ADMIN' },
  { email: 'staff1.demo@heavymach.test', role: 'STAFF' }, { email: 'staff2.demo@heavymach.test', role: 'STAFF' },
  { email: 'cliente1.demo@heavymach.test', role: 'CLIENT' }, { email: 'cliente2.demo@heavymach.test', role: 'CLIENT' }, { email: 'cliente3.demo@heavymach.test', role: 'CLIENT' },
];

const brands = ['HeavyMach Demo', 'Andes Demo', 'Perú Demo', 'Maqui Demo'];
const locations = ['Lima, Perú', 'Arequipa, Perú', 'Cusco, Perú', 'Trujillo, Perú', 'Piura, Perú', 'Ica, Perú', 'Junín, Perú', 'Tacna, Perú'];
export const DEMO_MACHINES = DEMO_CATEGORIES.flatMap(([category, categorySlug], i) => [1, 2].map((n) => ({
  code: `DEMO-${categorySlug.toUpperCase().replaceAll('-', '').slice(0, 8)}-${String(n).padStart(2, '0')}`,
  categorySlug, name: `${category} demostrativa ${n}`, brand: brands[(i + n) % brands.length], model: `HM-${String(i + 1).padStart(2, '0')}${n}`,
  serialNumber: `HM-DEMO-${String(i + 1).padStart(2, '0')}-${n}`, year: 2021 + (i + n) % 5, powerHP: 90 + i * 35,
  operatingWeight: 7500 + i * 4200, hourMeter: 500 + i * 175, dailyRate: 650 + i * 125, location: locations[(i + n) % locations.length],
  description: 'Equipo ficticio para demostración académica. La tarifa es ilustrativa y no es una oferta comercial.',
  operationalStatus: i * 2 + (n - 1) === 10 ? 'MAINTENANCE' : 'OPERATIONAL', active: true, featured: i < 3, images: [],
})));

function day(now, offset) {
  const value = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset));
  return value;
}
function span(now, startOffset, length) { return { startDate: day(now, startOffset), endDate: day(now, startOffset + length), rentalDays: length }; }
const cents = (value) => Number.isSafeInteger(value) && value >= 0;

export function buildDemoCommercialPlan({ clients, staff, machines, now = new Date() }) {
  if (clients.length < 3 || staff.length < 2 || machines.length < 12) throw new Error('Se requieren 3 clientes, 2 staff y 12 máquinas activas para el plan comercial.');
  const quotes = [];
  const quoteStatus = ['PENDING', 'QUOTED', 'ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'EXPIRED'];
  const quotePeriods = [10, 14, 60, 70, -1, -20, 90, 100, 20, 25, 40, 45];
  for (let i = 0; i < 12; i++) {
    const machine = machines[i];
    const status = quoteStatus[i];
    const period = span(now, quotePeriods[i], i === 4 ? 3 : i === 5 ? 3 : 2);
    const estimatedTotalCents = machine.dailyRateCents * period.rentalDays;
    const staffUser = staff[i % 2];
    const history = status === 'PENDING' ? { createdAt: day(now, -1), updatedAt: day(now, -1) }
      : status === 'QUOTED' ? { createdAt: day(now, -3), respondedAt: day(now, -2), updatedAt: day(now, -2) }
        : status === 'ACCEPTED' ? quotePeriods[i] <= 0
          ? { createdAt: day(now, quotePeriods[i] - 12), respondedAt: day(now, quotePeriods[i] - 10), acceptedAt: day(now, quotePeriods[i] - 8), updatedAt: day(now, quotePeriods[i] - 8) }
          : { createdAt: day(now, -4), respondedAt: day(now, -3), acceptedAt: day(now, -2), updatedAt: day(now, -2) }
          : status === 'REJECTED' ? { createdAt: day(now, -4), respondedAt: day(now, -3), rejectedAt: day(now, -2), updatedAt: day(now, -2) }
            : status === 'CANCELLED' ? { createdAt: day(now, -3), cancelledAt: day(now, -2), updatedAt: day(now, -2) }
              : { createdAt: day(now, -5), respondedAt: day(now, -4), updatedAt: day(now, -2) };
    const operatorRateCents = 6250;
    const finalTotalCents = ['QUOTED', 'ACCEPTED', 'REJECTED', 'EXPIRED'].includes(status) ? estimatedTotalCents + operatorRateCents * period.rentalDays : undefined;
    const validUntil = status === 'EXPIRED' ? day(now, -2) : status === 'QUOTED' ? day(now, 2) : ['ACCEPTED', 'REJECTED'].includes(status) ? day(now, quotePeriods[i] - 2) : undefined;
    const quote = {
      code: `DEMO-COT-${String(i + 1).padStart(3, '0')}`, userId: clients[i % 3]._id, machineId: machine._id,
      ...period, projectLocation: machine.location, workType: 'Movimiento de tierras de demostración', dailyHours: 8,
      includeOperator: true, includeTransport: false, dailyRateCents: machine.dailyRateCents, operatorRateCents,
      transportCostCents: 0, estimatedTotalCents, finalTotalCents, currency: 'PEN',
      observations: 'Registro ficticio para demostración; no constituye una oferta comercial.', status,
      ...(history.respondedAt ? { respondedBy: staffUser._id, respondedAt: history.respondedAt } : {}),
      ...(validUntil ? { validUntil } : {}),
      ...(history.acceptedAt ? { acceptedAt: history.acceptedAt } : {}),
      ...(history.rejectedAt ? { rejectedAt: history.rejectedAt } : {}),
      ...(history.cancelledAt ? { cancelledAt: history.cancelledAt } : {}),
      createdAt: history.createdAt, updatedAt: history.updatedAt,
    };
    if (!cents(quote.dailyRateCents) || !cents(quote.estimatedTotalCents) || (finalTotalCents !== undefined && !cents(finalTotalCents))) throw new Error(`Importe inválido en ${quote.code}.`);
    quotes.push(quote);
  }

  const reservationStatuses = ['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'CONFIRMED'];
  const reservationOffsets = [60, 70, -1, -20, 90, 100];
  const reservations = reservationStatuses.map((status, i) => {
    const quote = quotes[i + 2];
    const period = span(now, reservationOffsets[i], i === 2 || i === 3 ? 3 : 2);
    const reservation = {
      code: `DEMO-RES-${String(i + 1).padStart(3, '0')}`, quoteCode: quote.code, quoteId: undefined,
      userId: quote.userId, machineId: quote.machineId, ...period, totalCents: quote.finalTotalCents, currency: 'PEN', status,
      ...(status === 'PENDING' ? { createdAt: day(now, -1), updatedAt: day(now, -1) } : {}),
      ...(status === 'CONFIRMED' && i === 1 ? { confirmedBy: staff[0]._id, confirmedAt: day(now, -2), createdAt: day(now, -4), updatedAt: day(now, -2) } : {}),
      ...(status === 'IN_PROGRESS' ? { confirmedBy: staff[1]._id, confirmedAt: day(now, -8), startedAt: day(now, -1), createdAt: day(now, -10), updatedAt: day(now, -1) } : {}),
      ...(status === 'COMPLETED' ? { confirmedBy: staff[0]._id, confirmedAt: day(now, -25), startedAt: day(now, -20), completedAt: day(now, -17), createdAt: day(now, -28), updatedAt: day(now, -17) } : {}),
      ...(status === 'CANCELLED' ? { cancelledAt: day(now, -1), createdAt: day(now, -3), updatedAt: day(now, -1) } : {}),
      ...(i === 5 ? { confirmedBy: staff[1]._id, confirmedAt: day(now, -3), createdAt: day(now, -5), updatedAt: day(now, -1), cancellationRequestedAt: day(now, -1), cancellationReason: 'Cambio de cronograma del proyecto de demostración.', cancellationRequestStatus: 'PENDING', cancellationRequests: [{ reason: 'Cambio de cronograma del proyecto de demostración.', requestedAt: day(now, -1), status: 'PENDING' }] } : {}),
    };
    if (!cents(reservation.totalCents)) throw new Error(`Importe inválido en ${reservation.code}.`);
    return reservation;
  });

  const maintSpecs = [
    ['SCHEDULED', 8, 'PREVENTIVE', 35, 3], ['SCHEDULED', 9, 'CORRECTIVE', 42, 2],
    ['IN_PROGRESS', 10, 'CORRECTIVE', -1, 3], ['COMPLETED', 11, 'PREVENTIVE', -25, 2],
    ['COMPLETED', 12, 'CORRECTIVE', -18, 3], ['CANCELLED', 13, 'PREVENTIVE', 50, 2],
  ];
  const maintenances = maintSpecs.map(([status, machineIndex, type, startOffset, length], i) => ({
    code: `DEMO-MNT-${String(i + 1).padStart(3, '0')}`, machineId: machines[machineIndex]._id,
    type, ...span(now, startOffset, length), description: `${type === 'PREVENTIVE' ? 'Mantenimiento preventivo' : 'Mantenimiento correctivo'} ficticio de demostración.`,
    costCents: [0, 325000, 480000, 265000, 0, 0][i], currency: 'PEN', status, createdBy: staff[i % 2]._id,
    ...(status === 'SCHEDULED' ? { createdAt: day(now, -2), updatedAt: day(now, -2) } : {}),
    ...(status === 'IN_PROGRESS' ? { startedAt: day(now, -1), createdAt: day(now, -7), updatedAt: day(now, -1) } : {}),
    ...(status === 'COMPLETED' ? { startedAt: day(now, startOffset), completedAt: day(now, startOffset + length - 1), createdAt: day(now, startOffset - 5), updatedAt: day(now, startOffset + length - 1) } : {}),
    ...(status === 'CANCELLED' ? { cancelledAt: day(now, -1), createdAt: day(now, -3), updatedAt: day(now, -1) } : {}),
  }));
  return { quotes, reservations, maintenances };
}
