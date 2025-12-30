import { NextRequest, NextResponse } from 'next/server';
import { fetchSchedules } from '@/lib/telegram';

// Default channels to monitor
const DEFAULT_CHANNELS = [
  'svaborodin',        // ДТЕК Київські регіональні електромережі
  'daborodin',         // ДТЕК інфо
  'SvitloKyworBotInfo' // Ще один канал зі світлом
];

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  
  // Get parameters
  const subgroup = searchParams.get('subgroup') || '3.1';
  const channelsParam = searchParams.get('channels');
  
  // Parse channels
  let channels: string[];
  if (channelsParam) {
    channels = channelsParam.split(',').map(ch => ch.trim()).filter(Boolean);
  } else {
    channels = DEFAULT_CHANNELS;
  }

  try {
    const result = await fetchSchedules(channels, subgroup, 30);

    return NextResponse.json({
      success: true,
      subgroup,
      ...result,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching schedules:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch schedules',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// Revalidate every minute
export const revalidate = 60;
