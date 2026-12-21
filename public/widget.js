/* BookPulse embeddable widget loader.
 * Usage: <script src="https://YOUR_DOMAIN/widget.js" data-bookpulse-slug="your-business-slug"></script>
 * Or point data-bookpulse-url at a full widget URL (e.g. /widget?slug=your-business-slug).
 */
(function () {
  var script = document.currentScript;
  if (!script) return;

  var slug = script.getAttribute("data-bookpulse-slug");
  var url =
    script.getAttribute("data-bookpulse-url") ||
    new URL("/widget", script.src).href.replace(/\/widget\.js.*$/, "/widget");

  if (slug && url.indexOf("slug=") === -1) {
    url += (url.indexOf("?") === -1 ? "?" : "&") + "slug=" + encodeURIComponent(slug);
  }

  if (document.getElementById("bookpulse-widget-frame")) return;

  var iframe = document.createElement("iframe");
  iframe.id = "bookpulse-widget-frame";
  iframe.src = url;
  iframe.title = "AI Receptionist";
  iframe.setAttribute("loading", "lazy");
  iframe.style.cssText =
    "position:fixed;bottom:20px;right:20px;width:380px;max-width:calc(100vw - 32px);" +
    "height:600px;max-height:calc(100vh - 40px);border:0;border-radius:16px;" +
    "box-shadow:0 8px 30px rgba(0,0,0,.18);z-index:99999;background:#f8fafc;";

  document.body.appendChild(iframe);
})();
