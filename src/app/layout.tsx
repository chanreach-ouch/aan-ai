import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'អាន / Aan.ai — Client-Side Khmer Neural Studio',
  description:
    'Client-side Khmer AI media studio running entirely inside the browser using WebGPU and onnxruntime-web ($0 server inference cost). High-fidelity Khmer TTS, zero-shot voice cloning, automated ASR subtitling.',
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="km" className="scroll-smooth">
      <head>
        {/* Prevent third-party browser extensions (e.g. Urban VPN) from triggering Next.js dev error overlays */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                if (typeof window === 'undefined') return;

                function isExtensionError(err, msg, file) {
                  var str = (file || '') + ' ' + (msg || '') + ' ' + (err && err.stack ? err.stack : '');
                  return str.indexOf('chrome-extension://') !== -1 ||
                         str.indexOf('eppiocemhmnlbhjplcgkofciiegomcon') !== -1 ||
                         str.indexOf('M_ID') !== -1;
                }

                // Intercept global errors before Next.js error overlay
                window.addEventListener('error', function(e) {
                  if (isExtensionError(e.error, e.message, e.filename)) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    return true;
                  }
                }, true);

                // Intercept unhandled promise rejections
                window.addEventListener('unhandledrejection', function(e) {
                  if (e.reason && isExtensionError(e.reason, e.reason.message, '')) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    return true;
                  }
                }, true);

                // Intercept console.error calls from extension content scripts
                var origError = console.error;
                console.error = function() {
                  var argsStr = Array.prototype.slice.call(arguments).join(' ');
                  if (isExtensionError(null, argsStr, '')) {
                    return;
                  }
                  origError.apply(console, arguments);
                };
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-[#fafafa] text-zinc-900 font-sans antialiased selection:bg-zinc-900 selection:text-white flex flex-col justify-between">
        {children}
      </body>
    </html>
  );
}
