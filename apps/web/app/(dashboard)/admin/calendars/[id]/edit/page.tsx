"use server"

import { prisma } from '@repo/db';
import { getCurrentUser } from '@/lib/session';
import { hasAnyRole, ROLE } from '@/lib/rbac';
import { notFound, redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import RulesEditor, { type Rule } from '@/components/calendars/RulesEditor';
import FancyDateInput, { type FancyDateQuickAction } from '@/components/ui/FancyDateInput';
import { hhmmToMinutes } from '@/lib/time';

const WEEKDAYS = [
  { label: 'Sat', value: 6 },
  { label: 'Sun', value: 0 },
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
];

function toISODate(date: Date) {
  return date.toISOString().slice(0, 10);
}

const HOLIDAY_QUICK_ACTIONS: FancyDateQuickAction[] = (() => {
  const today = new Date();
  const tomorrow = new Date(today.getTime());
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(today.getTime());
  nextWeek.setDate(nextWeek.getDate() + 7);
  return [
    { label: 'Today', value: toISODate(today) },
    { label: 'Tomorrow', value: toISODate(tomorrow) },
    { label: 'Next week', value: toISODate(nextWeek) },
  ];
})();

function ensureThuFriClosed(days: number[]) {
  const set = new Set(days);
  set.add(4);
  set.add(5);
  return Array.from(set).sort((a, b) => a - b);
}

async function updateCalendar(formData: FormData) {
  'use server';
  const calId = String(formData.get('calendarId') || '');
  const user = await getCurrentUser();
  if (!calId || !user || !hasAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER])) {
    throw new Error('forbidden');
  }

  const name = String(formData.get('name') || '').trim();
  const timezone = String(formData.get('timezone') || '').trim();
  const weekendDays = formData
    .getAll('weekend')
    .map((value) => (typeof value === 'string' ? Number(value) : Number.NaN))
    .filter((n) => Number.isFinite(n))
    .map((n) => Math.trunc(n));
  const rulesJson = String(formData.get('rulesJson') || '[]');
  const rawRules: Array<{ weekday: number; isOff: boolean; start: string | null; end: string | null }> = JSON.parse(rulesJson);

  const calendar = await prisma.workCalendar.findFirst({ where: { id: calId, orgId: user.orgId } });
  if (!calendar) {
    throw new Error('not_found');
  }

  const enforcedWeekend = ensureThuFriClosed(weekendDays);
  const weekendSet = new Set(enforcedWeekend);

  const normalized = rawRules.map((rule) => {
    if (weekendSet.has(rule.weekday) || rule.isOff) {
      return { weekday: rule.weekday, isOff: true, startMin: null, endMin: null } satisfies Rule;
    }
    const startMin = hhmmToMinutes(rule.start ?? '') ?? hhmmToMinutes('09:00');
    const endMin = hhmmToMinutes(rule.end ?? '') ?? hhmmToMinutes('17:00');
    if (startMin == null || endMin == null || startMin >= endMin) {
      throw new Error('invalid_rule');
    }
    return { weekday: rule.weekday, isOff: false, startMin, endMin } satisfies Rule;
  });

  await prisma.workCalendar.update({
    where: { id: calId },
    data: { name, timezone, weekendDays: enforcedWeekend },
  });

  await prisma.$transaction(
    normalized.map((rule) =>
      prisma.calendarRule.upsert({
        where: { calendarId_weekday: { calendarId: calId, weekday: rule.weekday } },
        update: { isOff: rule.isOff, startMin: rule.startMin, endMin: rule.endMin },
        create: { calendarId: calId, weekday: rule.weekday, isOff: rule.isOff, startMin: rule.startMin, endMin: rule.endMin },
      })
    )
  );

  revalidatePath('/admin/calendars');
  revalidatePath(`/admin/calendars/${calId}`);
  revalidatePath(`/admin/calendars/${calId}/edit`);
  redirect(`/admin/calendars/${calId}`);
}

async function createHoliday(formData: FormData) {
  'use server';
  const user = await getCurrentUser();
  if (!user || !hasAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER])) {
    throw new Error('forbidden');
  }

  const calendarId = String(formData.get('calendarId') || '');
  const dateISO = String(formData.get('dateISO') || '').trim();
  const name = String(formData.get('hname') || '').trim();
  const isJalali = formData.get('isJalali') === 'on';
  const jalaliDate = String(formData.get('jalaliDate') || '').trim() || null;

  if (!calendarId || !dateISO || !name) {
    throw new Error('invalid_holiday');
  }

  const date = new Date(`${dateISO}T00:00:00.000Z`);

  await prisma.holiday.create({
    data: {
      orgId: user.orgId,
      date,
      name,
      isJalali,
      jalaliDate,
    },
  });

  revalidatePath('/admin/calendars');
  revalidatePath(`/admin/calendars/${calendarId}`);
  revalidatePath(`/admin/calendars/${calendarId}/edit`);
}

async function deleteHoliday(formData: FormData) {
  'use server';
  const user = await getCurrentUser();
  if (!user || !hasAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER])) {
    throw new Error('forbidden');
  }

  const calendarId = String(formData.get('calendarId') || '');
  const holidayId = String(formData.get('holidayId') || '');
  if (!calendarId || !holidayId) throw new Error('invalid_holiday');

  await prisma.holiday.delete({ where: { id: holidayId } });
  revalidatePath('/admin/calendars');
  revalidatePath(`/admin/calendars/${calendarId}`);
  revalidatePath(`/admin/calendars/${calendarId}/edit`);
}

async function deleteCalendar(formData: FormData) {
  'use server';
  const calId = String(formData.get('calendarId') || '');
  const user = await getCurrentUser();
  if (!calId || !user || !hasAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER])) {
    throw new Error('forbidden');
  }

  const calendar = await prisma.workCalendar.findFirst({
    where: { id: calId, orgId: user.orgId },
    include: { _count: { select: { assignments: true } } },
  });

  if (!calendar) throw new Error('not_found');
  if (calendar._count.assignments > 0) throw new Error('in_use');

  await prisma.workCalendar.delete({ where: { id: calId } });

  revalidatePath('/admin/calendars');
  redirect('/admin/calendars');
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const allowed = !!user && hasAnyRole(user, [ROLE.SUPER_ADMIN, ROLE.IT_MANAGER, ROLE.HR_MANAGER]);
  if (!allowed || !user) return <p className="text-sm text-red-600">You do not have access.</p>;

  const cal = await prisma.workCalendar.findUnique({
    where: { id, orgId: user.orgId },
    include: { rules: true, _count: { select: { assignments: true } } },
  });
  if (!cal) notFound();

  const holidays = await prisma.holiday.findMany({
    where: { orgId: user.orgId },
    orderBy: { date: 'desc' },
    take: 50,
  });

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Edit calendar</h1>
          <p className="text-sm text-gray-600">
            Modify name, timezone, weekend setup, and daily hours. Thursdays and Fridays remain closed automatically.
          </p>
        </div>
        <form action={deleteCalendar}>
          <input type="hidden" name="calendarId" value={cal.id} />
          <button
            type="submit"
            className="rounded-lg bg-red-600 px-3 py-2 text-sm text-white hover:bg-red-700 disabled:opacity-60"
            disabled={cal._count.assignments > 0}
            title={cal._count.assignments > 0 ? 'Calendar is assigned to users' : 'Delete calendar'}
          >
            Delete
          </button>
        </form>
      </div>

      <form action={updateCalendar} className="mb-6 grid grid-cols-1 gap-4">
        <input type="hidden" name="calendarId" value={cal.id} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm font-medium">Name</label>
            <input name="name" defaultValue={cal.name} className="w-full rounded-lg border border-gray-300 px-3 py-2" required />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Timezone</label>
            <input name="timezone" defaultValue={cal.timezone} className="w-full rounded-lg border border-gray-300 px-3 py-2" required />
            <p className="mt-1 text-xs text-gray-500">IANA TZ (e.g., Asia/Tehran)</p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Weekend days</label>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((day) => (
                <label key={day.value} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                  <input type="checkbox" name="weekend" value={day.value} defaultChecked={cal.weekendDays.includes(day.value)} />
                  {day.label} ({day.value})
                </label>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold">Weekly rules</label>
          <RulesEditor
            initial={Array.from({ length: 7 }).map((_, index) => {
              const found = cal.rules.find((rule) => rule.weekday === index);
              return found
                ? { weekday: index, isOff: found.isOff, startMin: found.startMin ?? null, endMin: found.endMin ?? null }
                : { weekday: index, isOff: true, startMin: null, endMin: null };
            })}
          />
        </div>

        <div className="flex items-center gap-3">
          <button className="rounded-lg bg-gray-900 px-4 py-2 text-white hover:bg-black">Save changes</button>
          <a href={`/admin/calendars/${cal.id}`} className="rounded-lg border px-4 py-2 hover:bg-gray-50">Cancel</a>
        </div>
      </form>

      <section>
        <h2 className="mb-2 text-sm font-semibold">Holidays (org)</h2>
        <p className="mb-2 text-xs text-gray-500">
          Add special closures here. Any day listed becomes a full-day holiday for every calendar in the organisation.
        </p>

        <form action={createHoliday} className="mb-3 space-y-3 rounded-2xl border border-gray-200 bg-white/80 p-4 shadow-sm">
          <input type="hidden" name="calendarId" value={cal.id} />
          <FancyDateInput
            label="Date"
            name="dateISO"
            className="w-full"
            quickActions={HOLIDAY_QUICK_ACTIONS}
            helper="ISO format. Use quick picks for common choices."
            required
          />
          <div>
            <label className="mb-1 block text-xs font-medium">Holiday name</label>
            <input name="hname" placeholder="Jashn-e Sadeh" className="w-full rounded-lg border border-gray-300 px-3 py-2" required />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-600">
              <input type="checkbox" name="isJalali" defaultChecked />
              Jalali calendar
            </label>
            <input
              name="jalaliDate"
              placeholder="1404-01-01"
              className="w-full flex-1 rounded-lg border border-gray-300 px-3 py-2 md:w-auto"
            />
          </div>
          <div className="flex justify-end">
            <button className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-black">Add holiday</button>
          </div>
        </form>

        {!holidays.length ? (
          <p className="text-sm text-gray-600">No holidays yet.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs font-semibold text-gray-600">
                <tr>
                  <th className="px-3 py-2">Date (UTC)</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Jalali</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {holidays.map((holiday) => {
                  const date = new Date(holiday.date);
                  const dateStr = date.toISOString().slice(0, 10);
                  return (
                    <tr key={holiday.id} className="border-t">
                      <td className="px-3 py-2 font-mono">{dateStr}</td>
                      <td className="px-3 py-2">{holiday.name}</td>
                      <td className="px-3 py-2">{holiday.jalaliDate ?? (holiday.isJalali ? '—' : '')}</td>
                      <td className="px-3 py-2 text-right">
                        <form action={deleteHoliday}>
                          <input type="hidden" name="calendarId" value={cal.id} />
                          <input type="hidden" name="holidayId" value={holiday.id} />
                          <button className="rounded-lg border px-3 py-1.5 text-xs hover:bg-gray-50">Delete</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
