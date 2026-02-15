/// <reference types="vite/client" />

interface Window {
  fbq: (
    type: 'track' | 'trackCustom' | 'init',
    eventName: string,
    params?: {
      value?: number;
      currency?: string;
      content_name?: string;
      content_type?: string;
      content_ids?: string[];
      [key: string]: unknown;
    }
  ) => void;
  dataLayer?: Record<string, unknown>[];
}
