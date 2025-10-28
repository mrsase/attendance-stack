import { NextResponse } from 'next/server';
import { Prisma, prisma } from '@repo/db';
import { z } from 'zod';
import { requireUser } from '@/lib/session';

const Body = z.object({
  type: z.enum(['CLOCK_IN', 'CLOCK_OUT']).optional(),     // if omitted => toggle
  notes: z.string().max(500).optional(),
  source: z.enum(['WEB', 'MOBILE', 'KIOSK']).optional(),  // default WEB
  wifiBSSID: z.string().min(1).optional(),                // BSSID or SSID (case-insensitive match)
  lat: z.number().optional(),
  lng: z.number().optional(),
});

function getIP(req: Request) {
  const xf = req.headers.get('x-forwarded-for');
  if (xf) return xf.split(',')[0]!.trim();
  return req.headers.get('x-real-ip') ?? undefined;
}

function toRad(x: number) { return (x * Math.PI) / 180; }
function metersBetween(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const la1 = toRad(aLat);
  const la2 = toRad(bLat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const a = sinDLat * sinDLat + Math.cos(la1) * Math.cos(la2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function normalizeWifi(val?: string | null) {
  return (val ?? '').trim().toLowerCase();
}

// Throttle accidental double-punches (seconds)
const THROTTLE_SECONDS = parseInt(process.env.PUNCH_THROTTLE_SECONDS ?? '12', 10);

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = Body.safeParse(await req.json().catch(() => ({})));
    if (!body.success) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }
    const { type, notes, source = 'WEB', wifiBSSID, lat, lng } = body.data;

    // Determine next type (toggle) if not provided
    const last = await prisma.attendanceEvent.findFirst({
      where: { userId: user.id },
      orderBy: { at: 'desc' },
      select: { type: true, at: true },
    });

    // Throttle guard
    const now = new Date();
    if (last) {
      const delta = (now.getTime() - new Date(last.at).getTime()) / 1000;
      const remain = Math.max(0, Math.ceil(THROTTLE_SECONDS - delta));
      if (delta < THROTTLE_SECONDS) {
        return NextResponse.json(
          { error: 'too_soon', retryAfterSeconds: remain },
          { status: 429 }
        );
      }
    }

    const nextType = type ?? (last?.type === 'CLOCK_IN' ? 'CLOCK_OUT' : 'CLOCK_IN');

    // Fetch org sites
    const sites = await prisma.workSite.findMany({ where: { orgId: user.orgId } });

    let matchedSiteName: string | null = null;
    let withinGeofence: boolean | null = null;

    // Prefer Wi-Fi match
    const wifiNorm = normalizeWifi(wifiBSSID);
    if (wifiNorm && sites.length) {
      for (const s of sites) {
        const anyMatch = (s.wifiSSIDs ?? []).some((entry) => normalizeWifi(entry) === wifiNorm);
        if (anyMatch) {
          withinGeofence = true;
          matchedSiteName = s.name;
          break;
        }
      }
      if (withinGeofence === null) withinGeofence = false;
    }

    // GPS fallback
    if (withinGeofence === null && typeof lat === 'number' && typeof lng === 'number' && sites.length) {
      let inAny = false;
      let foundName: string | null = null;
      for (const s of sites) {
        const d = metersBetween(Number(lat), Number(lng), Number(s.latitude), Number(s.longitude));
        if (d <= s.radiusMeters) {
          inAny = true;
          foundName = s.name;
          break;
        }
      }
      withinGeofence = inAny;
      matchedSiteName = foundName;
    }

    const ip = getIP(req);

    const ev = await prisma.attendanceEvent.create({
      data: {
        userId: user.id,
        type: nextType,
        source,
        at: now, // server time
        latitude: typeof lat === 'number' ? new Prisma.Decimal(lat) : null,
        longitude: typeof lng === 'number' ? new Prisma.Decimal(lng) : null,
        withinGeofence: withinGeofence ?? null,
        ip: ip ?? null,
        wifiBSSID: wifiBSSID ?? null,
        notes: notes ?? null,
      },
    });

    return NextResponse.json({
      ok: true,
      event: {
        id: ev.id,
        type: ev.type,
        at: ev.at,
        withinGeofence: ev.withinGeofence,
        site: matchedSiteName, // <- site name included
      },
      next: nextType,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.message === 'unauthorized') {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
    console.error(error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
