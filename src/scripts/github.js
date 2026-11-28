
const GITHUB_USERNAME = "ramadhan122";
const CACHE_KEY = "porto_github_data_v1";
const CACHE_DURATION = 30 * 60 * 1000; // 30 menit

const projectContainer = document.querySelector("#github-projects");
const projectStatus = document.querySelector("#projects-status");
const skillContainer = document.querySelector("#github-skills");
const skillStatus = document.querySelector("#skills-status");

// Membaca cache
function readCache() {
    try {
        const saved = localStorage.getItem(CACHE_KEY);
        return saved ? JSON.parse(saved) : null;
    } catch {
        return null;
    }
}

// Menyimpan cache
function saveCache(data) {
    localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
            savedAt: Date.now(),
            data
        })
    );
}

// Mengambil repositori publik
async function fetchRepositories() {
    const response = await fetch(
        `https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=updated&direction=desc&per_page=100`
    );

    if (!response.ok) {
        throw new Error(`GitHub API error: ${response.status}`);
    }

    const repositories = await response.json();

    return repositories
        .filter(repo => !repo.fork && !repo.archived)
        .sort(
            (a, b) =>
                new Date(b.updated_at) - new Date(a.updated_at)
        )
        .slice(0, 8);
}

// Mengambil statistik bahasa dari repositori
async function fetchLanguages(repositories) {
    const results = await Promise.all(
        repositories.map(async repo => {
            try {
                const response = await fetch(repo.languages_url);

                if (!response.ok) return {};

                return await response.json();
            } catch {
                return {};
            }
        })
    );

    const totals = {};

    for (const languages of results) {
        for (const [language, bytes] of Object.entries(languages)) {
            totals[language] = (totals[language] || 0) + bytes;
        }
    }

    const totalBytes = Object.values(totals).reduce(
        (sum, bytes) => sum + bytes,
        0
    );

    return Object.entries(totals)
        .map(([name, bytes]) => ({
            name,
            bytes,
            percentage: totalBytes
                ? (bytes / totalBytes) * 100
                : 0
        }))
        .sort((a, b) => b.bytes - a.bytes);
}

// Mengambil data GitHub dengan cache
async function getGitHubData() {
    const cached = readCache();

    if (
        cached &&
        cached.data &&
        Date.now() - cached.savedAt < CACHE_DURATION
    ) {
        return cached.data;
    }

    const repositories = await fetchRepositories();
    const skills = await fetchLanguages(repositories);

    const data = {
        repositories,
        skills
    };

    saveCache(data);

    return data;
}

// Membuat elemen HTML dengan aman
function createElement(tag, className, text = "") {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text) element.textContent = text;

    return element;
}

// Menampilkan proyek
function renderProjects(repositories) {
    projectContainer.replaceChildren();

    if (!repositories.length) {
        projectStatus.textContent = "Belum ada repositori publik yang ditemukan.";
        return;
    }

    projectStatus.textContent =
        `${repositories.length} proyek terbaru dari GitHub`;

    repositories.forEach(repo => {
        const card = createElement("article", "card");

        const title = createElement("h3", "", repo.name);
        const description = createElement(
            "p",
            "",
            repo.description || "Tidak ada deskripsi proyek."
        );

        const tags = createElement("div", "tag-list");

        if (repo.language) {
            tags.appendChild(
                createElement("span", "tag", repo.language)
            );
        }

        tags.appendChild(
            createElement(
                "span",
                "tag",
                `★ ${repo.stargazers_count}`
            )
        );

        const link = createElement("a", "", "Lihat Repository");

        link.href = repo.html_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        card.append(title, description, tags, link);
        projectContainer.appendChild(card);
    });
}

// Menampilkan skill
function renderSkills(skills) {
    skillContainer.replaceChildren();

    if (!skills.length) {
        skillStatus.textContent =
            "Belum ada data bahasa pemrograman dari GitHub.";
        return;
    }

    skillStatus.textContent =
        "Bahasa pemrograman berdasarkan aktivitas repositori publik";

    skills.forEach(skill => {
        const stat = createElement("div", "github-skill");

        const header = createElement("div", "github-skill-header");
        const name = createElement("strong", "", skill.name);
        const percentage = createElement(
            "span",
            "",
            `${skill.percentage.toFixed(1)}%`
        );

        const track = createElement("div", "github-skill-track");
        const bar = createElement("div", "github-skill-bar");

        bar.style.width = `${skill.percentage}%`;

        header.append(name, percentage);
        track.appendChild(bar);
        stat.append(header, track);

        skillContainer.appendChild(stat);
    });
}

// Menjalankan integrasi
async function initializeGitHub() {
    try {
        const data = await getGitHubData();

        renderProjects(data.repositories);
        renderSkills(data.skills);
    } catch (error) {
        console.error("Gagal mengambil data GitHub:", error);

        projectStatus.textContent =
            "Gagal memuat proyek. Periksa koneksi internet atau coba lagi nanti.";

        skillStatus.textContent =
            "Data skill GitHub belum dapat dimuat.";
    }
}

initializeGitHub();
