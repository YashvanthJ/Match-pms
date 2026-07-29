// Cross-platform "print" helper. On web, opens a printable window with HTML
// and calls window.print(). On mobile, shares plain text via Share.share.
import { Platform, Share } from 'react-native';

export type PrintOptions = {
  title: string;
  html: string;   // used on web
  text: string;   // fallback for mobile share
};

export async function printDocument({ title, html, text }: PrintOptions) {
  if (Platform.OS === 'web') {
    try {
      // @ts-ignore
      const w = window.open('', '_blank', 'width=800,height=1000');
      if (!w) throw new Error('Popup blocked');
      w.document.open();
      w.document.write(`<!DOCTYPE html><html><head><title>${escapeHtml(title)}</title><meta charset="utf-8"><style>
      * { box-sizing: border-box; }
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 32px; color: #1c1c1c; }
      h1 { font-size: 22px; margin: 0 0 4px; }
      h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 1px; color: #4A6051; border-bottom: 1px solid #ccc; padding-bottom: 4px; margin: 24px 0 8px; }
      .row { display: flex; justify-content: space-between; padding: 4px 0; font-size: 13px; }
      .row .label { color: #666; }
      .row .value { font-weight: 600; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      table th, table td { padding: 6px 8px; border-bottom: 1px solid #eee; text-align: left; }
      table th { background: #f4f4f2; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; color: #666; }
      .total { font-size: 15px; font-weight: 800; }
      .muted { color: #888; font-size: 11px; }
      .brand { color: #4A6051; font-weight: 800; }
      @media print { body { padding: 24px; } }
      </style></head><body>${html}<script>window.onload=function(){setTimeout(function(){window.print();}, 300);};</script></body></html>`);
      w.document.close();
      return { ok: true } as const;
    } catch (e: any) {
      return { ok: false as const, error: e?.message || 'Print failed' };
    }
  }
  // Native fallback: share as text
  try {
    await Share.share({ title, message: text });
    return { ok: true } as const;
  } catch (e: any) {
    return { ok: false as const, error: e?.message || 'Share failed' };
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
