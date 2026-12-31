import { translatePage } from "./translator.js";

const currentPage =
window.location.pathname.split("/").pop();

document.body.insertAdjacentHTML(
"beforeend",

`
<nav class="bottom-nav">

<a href="dashboard.html"
class="nav-item ${currentPage==="dashboard.html"?"active":""}">

🏠

<span data-i18n="navHome">Home</span>

</a>

<a href="scan.html"
class="nav-item ${currentPage==="scan.html"?"active":""}">

📷

<span data-i18n="navScan">Scan</span>

</a>

<a href="assistant.html"
class="nav-item ${currentPage==="assistant.html"?"active":""}">

🤖

<span data-i18n="navAI">AI</span>

</a>

<a href="history.html"
class="nav-item ${currentPage==="history.html"?"active":""}">

📜

<span data-i18n="navHistory">History</span>

</a>

<a href="profile.html"
class="nav-item ${currentPage==="profile.html"?"active":""}">

👤

<span data-i18n="navProfile">Profile</span>

</a>

</nav>
`
);

// The nav is injected after the first translation pass, so translate it now.
translatePage();
