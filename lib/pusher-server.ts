import PusherServer from 'pusher';

const isConfigured = process.env.PUSHER_APP_ID && process.env.NEXT_PUBLIC_PUSHER_KEY && process.env.PUSHER_SECRET;

export const pusherServer = isConfigured
  ? new PusherServer({
    appId: process.env.PUSHER_APP_ID!,
    key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
    secret: process.env.PUSHER_SECRET!,
    cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'us2',
    useTLS: true,
  })
  : {
    trigger: async (channel: string | string[], event: string, data: any) => {
      // console.warn(`[MockPusher] Triggered ${event} on ${channel} (Pusher not configured)`);
      return { status: 200, statusText: "OK" } as any;
    }
  } as unknown as PusherServer;