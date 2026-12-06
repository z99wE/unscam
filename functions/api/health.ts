interface Env {
  ADAPTION_API_KEY?: string;
  ADAPTION_MODEL?: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  return new Response(
    JSON.stringify({
      status: 'ok',
      service: 'unscam-edge',
      aiConfigured: Boolean(env.ADAPTION_API_KEY && env.ADAPTION_API_KEY !== 'pt_live_your_key_here'),
      model: env.ADAPTION_MODEL ?? 'deepseek-v4-flash',
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    }
  );
};
