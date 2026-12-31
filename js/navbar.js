const currentPage = window.location.pathname.split("/").pop();

const items = [
    { href: "dashboard.html", icon: "🏠", label: "Home" },
    { href: "scan.html", icon: "📷", label: "Scan" },
    { href: "assistant.html", icon: "🤖", label: "AI" },
    { href: "history.html", icon: "📜", label: "History" },
    { href: "profile.html", icon: "👤", label: "Profile" },
];

const nav = document.createElement("nav");
nav.className = "bottom-nav";
nav.setAttribute("aria-label", "Primary");

items.forEach((item) => {
    const link = document.createElement("a");
    link.href = item.href;

    const active = currentPage === item.href;
    link.className = `nav-item${active ? " active" : ""}`;

    if (active) {
        link.setAttribute("aria-current", "page");
    }

    const icon = document.createElement("span");
    icon.className = "nav-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = item.icon;

    const label = document.createElement("span");
    label.className = "nav-label";
    label.textContent = item.label;

    link.append(icon, label);
    nav.appendChild(link);
});

document.body.appendChild(nav);