interface Env {
  APEX_API_KEY: string;
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const apiKey = context.env.APEX_API_KEY;

  if (!apiKey) {
    return new Response(
      JSON.stringify({ unavailable: true, reason: 'APEX_API_KEY_MISSING' }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  try {
    const response = await fetch(
      `https://api.apexlegendsstatus.com/maprotation?auth=${encodeURIComponent(apiKey)}&version=2`
    );

    if (!response.ok) {
      throw new Error(`External API error: ${response.status}`);
    }

    const data = await response.json();

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=60',
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: '맵 로테이션 정보를 가져오는데 실패했습니다.' }),
      {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};
