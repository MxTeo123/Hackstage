const url = new URL("guest.html", location.href);
if(new URLSearchParams(location.search).has("friend")){url.search="?friend=1";document.querySelector("footer a").href="guest.html?friend=1"}
if (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  url.hostname = "172.20.10.13";
const qr = qrcode(0, "M");
qr.addData(url.href);
qr.make();
document.getElementById("qr").innerHTML = qr.createSvgTag(6, 12);
const copy = document.getElementById("copy");
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(url.href);
    copy.textContent = "Link copied ✓";
  } catch {
    const field = document.createElement("input");
    field.value = url.href;
    field.readOnly = true;
    copy.after(field);
    field.select();
    if (document.execCommand("copy")) {
      copy.textContent = "Link copied ✓";
      field.remove();
    } else copy.textContent = "Copy selected link";
  }
};
document.getElementById("share").onclick = async () => {
  if (!navigator.share) return copy.click();
  try {
    await navigator.share({ title: "Join my crew", url: url.href });
  } catch (e) {
    if (e.name !== "AbortError") copy.click();
  }
};
