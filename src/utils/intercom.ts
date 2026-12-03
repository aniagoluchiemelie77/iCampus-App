/**
 * Intercom's Messenger. Browsers load it straight into the page; the phone
 * apps show the same Messenger in a WebView (SupportChatScreen), so there is
 * no extra native SDK to build.
 */
export interface LiveChatSession {
  appId: string;
  userToken: string;
  apiBase: string;
}

const bootSettings = ({ appId, userToken, apiBase }: LiveChatSession) => ({
  app_id: appId,
  api_base: apiBase,
  intercom_user_jwt: userToken,
  hide_default_launcher: true,
});

const widgetUrl = (appId: string) =>
  `https://widget.intercom.io/widget/${encodeURIComponent(appId)}`;

/** Opens the Messenger over the current page (web only). */
export const openIntercomOnWeb = (session: LiveChatSession) =>
  new Promise<void>((resolve, reject) => {
    const page = globalThis as any;
    const open = () => {
      // Clears whoever used this browser before.
      page.Intercom('shutdown');
      page.Intercom('boot', bootSettings(session));
      page.Intercom('show');
      resolve();
    };
    if (page.Intercom) {
      open();
      return;
    }
    const script = page.document.createElement('script');
    script.src = widgetUrl(session.appId);
    script.async = true;
    script.onload = open;
    script.onerror = () => {
      script.remove();
      reject(new Error('Live chat could not be loaded.'));
    };
    page.document.head.appendChild(script);
  });

/** Signs the Messenger out of this browser (no-op if it was never opened). */
export const closeIntercomOnWeb = () => (globalThis as any).Intercom?.('shutdown');

/** Page for the WebView. Posts "ready", "closed" or "error" to the app. */
export const intercomPage = (session: LiveChatSession) => {
  // "<" is escaped so a value can't close the script tag.
  const json = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
  <head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"></head>
  <body>
    <script>
      var post = function (message) { window.ReactNativeWebView.postMessage(message); };
      var script = document.createElement('script');
      script.src = ${json(widgetUrl(session.appId))};
      script.onerror = function () { post('error'); };
      script.onload = function () {
        Intercom('shutdown');
        Intercom('boot', ${json(bootSettings(session))});
        Intercom('onShow', function () { post('ready'); });
        Intercom('onHide', function () { post('closed'); });
        Intercom('show');
      };
      document.head.appendChild(script);
    </script>
  </body>
</html>`;
};
