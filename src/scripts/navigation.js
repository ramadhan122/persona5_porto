
(() => {
    // Hanya mengambil menu utama di sidebar
    const tabs = [
        ...document.querySelectorAll(".side nav [role='tab']")
    ];

    // Hanya mengambil panel utama, bukan panel di dalamnya
    const panels = [
        ...document.querySelectorAll("main > .panel[role='tabpanel']")
    ];

    let currentTab = Math.max(
        0,
        tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true")
    );

    // Generate skill indicators
    document.querySelectorAll(".pips").forEach((element) => {
        const level = Number(element.dataset.n);

        for (let i = 0; i < 5; i++) {
            const pip = document.createElement("i");

            if (i < level) {
                pip.className = "on";
                pip.style.animationDelay = `${0.5 + i * 0.09}s`;
            }

            element.appendChild(pip);
        }
    });

    // Switch active tab
    function go(index) {
        currentTab = (index + tabs.length) % tabs.length;

        tabs.forEach((tab, i) => {
            tab.setAttribute(
                "aria-selected",
                i === currentTab ? "true" : "false"
            );
        });

        panels.forEach((panel, i) => {
            panel.hidden = i !== currentTab;
        });
    }

    // Navigation click
    tabs.forEach((tab, index) => {
        tab.addEventListener("click", () => {
            go(index);
        });
    });

    // Keyboard navigation
    document.addEventListener("keydown", (event) => {
        if (
            event.key === "ArrowDown" ||
            event.key === "ArrowRight"
        ) {
            event.preventDefault();
            go(currentTab + 1);
            tabs[currentTab].focus();
        }

        if (
            event.key === "ArrowUp" ||
            event.key === "ArrowLeft"
        ) {
            event.preventDefault();
            go(currentTab - 1);
            tabs[currentTab].focus();
        }
    });

    // Pastikan panel awal sesuai menu aktif
    go(currentTab);
})();
