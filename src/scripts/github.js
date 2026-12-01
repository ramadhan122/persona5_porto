
const GITHUB_USERNAME = "ramadhan122";
const CACHE_KEY = "porto_github_data_v4";
const CACHE_DURATION = 30 * 60 * 1000;
const MAX_REPOSITORIES = 30;

const projectContainer = document.querySelector("#github-projects");
const projectStatus = document.querySelector("#projects-status");
const skillContainer = document.querySelector("#github-skills");
const skillStatus = document.querySelector("#skills-status");

// ========================================
// CACHE
// ========================================

function readCache() {
    try {
        const saved = localStorage.getItem(CACHE_KEY);
        if (!saved) return null;

        const cache = JSON.parse(saved);

        if (
            !cache.data ||
            !Array.isArray(cache.data.repositories) ||
            !Array.isArray(cache.data.skills)
        ) {
            return null;
        }

        return cache;
    } catch {
        return null;
    }
}

function saveCache(data) {
    try {
        localStorage.setItem(
            CACHE_KEY,
            JSON.stringify({
                savedAt: Date.now(),
                data
            })
        );
    } catch (error) {
        console.warn("Gagal menyimpan cache:", error);
    }
}

// ========================================
// GITHUB REPOSITORIES
// ========================================



async function fetchRepositories() {
    const response = await fetch(
        "https://porto-github-api-hall-59e1.ramadhansulthonalfanie.workers.dev/repos"
    );

    if (!response.ok) {
        const message = await response.text();

        console.error("Cloudflare Worker Status:", response.status);
        console.error("Worker Response:", message);

        throw new Error(
            `Cloudflare Worker error: ${response.status} - ${message}`
        );
    }

    return await response.json();
}



// ========================================
// DETEKSI TECH STACK
// ========================================

const FRAMEWORKS = {
    "astro": "Astro",
    "react": "React",
    "next": "Next.js",
    "nextjs": "Next.js",
    "vue": "Vue.js",
    "nuxt": "Nuxt",
    "svelte": "Svelte",
    "angular": "Angular",
    "express": "Express.js",
    "fastify": "Fastify",
    "tailwindcss": "Tailwind CSS",
    "bootstrap": "Bootstrap",
    "laravel/framework": "Laravel",
    "django": "Django",
    "flask": "Flask",
    "fastapi": "FastAPI",
    "spring-boot": "Spring Boot"
};

const DATABASES = {
    "sqlite": "SQLite",
    "sqlite3": "SQLite",
    "better-sqlite3": "SQLite",
    "sql.js": "SQLite",
    "mysql": "MySQL",
    "mysql2": "MySQL",
    "pymysql": "MySQL",
    "psycopg2": "PostgreSQL",
    "psycopg": "PostgreSQL",
    "pg": "PostgreSQL",
    "postgres": "PostgreSQL",
    "mongodb": "MongoDB",
    "mongoose": "MongoDB",
    "redis": "Redis"
};

const TOOLS = {
    "vite": "Vite",
    "webpack": "Webpack",
    "eslint": "ESLint",
    "prettier": "Prettier",
    "typescript": "TypeScript",
    "jest": "Jest",
    "vitest": "Vitest",
    "playwright": "Playwright",
    "cypress": "Cypress"
};

function createTechCategories() {
    return {
        "Languages": new Set(),
        "Frameworks": new Set(),
        "Database": new Set(),
        "Tools": new Set()
    };
}

function detectDependencies(text, categories) {
    const normalized = text.toLowerCase();

    Object.entries(FRAMEWORKS).forEach(([key, name]) => {
        if (
            normalized.includes(`"${key}"`) ||
            normalized.includes(`${key}==`) ||
            normalized.includes(`${key}>=`) ||
            normalized.includes(`${key}~=`)
        ) {
            categories.Frameworks.add(name);
        }
    });

    Object.entries(DATABASES).forEach(([key, name]) => {
        if (
            normalized.includes(`"${key}"`) ||
            normalized.includes(`${key}==`) ||
            normalized.includes(`${key}>=`) ||
            normalized.includes(`${key}~=`)
        ) {
            categories.Database.add(name);
        }
    });

    Object.entries(TOOLS).forEach(([key, name]) => {
        if (
            normalized.includes(`"${key}"`) ||
            normalized.includes(`${key}==`) ||
            normalized.includes(`${key}>=`) ||
            normalized.includes(`${key}~=`)
        ) {
            categories.Tools.add(name);
        }
    });

    // Deteksi SQLite dari konfigurasi atau dokumentasi
    if (
        /\bsqlite3?\b|better-sqlite3|sqlite\.db|\.sqlite3?\b/i.test(text)
    ) {
        categories.Database.add("SQLite");
    }
}

// Mengambil file konfigurasi dari repository
async function fetchRepositoryFiles(repo) {
    const branch = encodeURIComponent(repo.default_branch || "main");

    const files = [
        "package.json",
        "composer.json",
        "requirements.txt",
        "pyproject.toml",
        "Pipfile",
        "README.md"
    ];

    const results = await Promise.all(
        files.map(async file => {
            try {
                const url =
                    `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${encodeURIComponent(repo.name)}/${branch}/${file}`;

                const response = await fetch(url);

                if (!response.ok) return "";

                return await response.text();
            } catch {
                return "";
            }
        })
    );

    return results.join("\n");
}

// Batas concurrency agar tidak membanjiri request
async function mapWithLimit(items, limit, callback) {
    const results = new Array(items.length);
    let index = 0;

    async function worker() {
        while (index < items.length) {
            const current = index++;

            results[current] = await callback(items[current]);
        }
    }

    await Promise.all(
        Array.from(
            { length: Math.min(limit, items.length) },
            () => worker()
        )
    );

    return results;
}

async function calculateTechStack(repositories) {
    const categories = createTechCategories();

    // Bahasa utama berdasarkan GitHub
    repositories.forEach(repo => {
        if (repo.language) {
            categories.Languages.add(repo.language);
        }
    });

    // Ambil konfigurasi maksimal 30 repository terbaru
    const selectedRepositories = repositories.slice(
        0,
        MAX_REPOSITORIES
    );

    const repositoryFiles = await mapWithLimit(
        selectedRepositories,
        4,
        fetchRepositoryFiles
    );

    repositoryFiles.forEach(text => {
        if (text) {
            detectDependencies(text, categories);
        }
    });

    return Object.entries(categories)
        .map(([category, technologies]) => ({
            category,
            items: [...technologies].sort()
        }))
        .filter(group => group.items.length > 0);
}

// ========================================
// GITHUB DATA + CACHE
// ========================================

async function getGitHubData() {
    const cached = readCache();

    if (
        cached &&
        Date.now() - cached.savedAt < CACHE_DURATION
    ) {
        return {
            data: cached.data,
            stale: false
        };
    }

    try {
        const repositories = await fetchRepositories();

        const skills = await calculateTechStack(repositories);

        const data = {
            repositories,
            skills
        };

        saveCache(data);

        return {
            data,
            stale: false
        };
    } catch (error) {
        console.error("GitHub API gagal:", error);

        if (cached) {
            return {
                data: cached.data,
                stale: true
            };
        }

        throw error;
    }
}

// ========================================
// HTML ELEMENT HELPER
// ========================================

function createElement(tag, className, text = "") {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text) {
        element.textContent = text;
    }

    return element;
}

// ========================================
// RENDER PROJECTS
// ========================================

function renderProjects(repositories, stale = false) {
    if (!projectContainer || !projectStatus) return;

    projectContainer.replaceChildren();

    if (!repositories.length) {
        projectStatus.textContent =
            "Belum ada repositori publik yang ditemukan.";
        return;
    }

    projectStatus.textContent =
        `${repositories.length} proyek publik dari GitHub` +
        (stale ? " (data cache)" : "");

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

// ========================================
// RENDER TECH STACK
// ========================================

function renderSkills(skills, stale = false) {
    if (!skillContainer || !skillStatus) return;

    skillContainer.replaceChildren();

    if (!skills.length) {
        skillStatus.textContent =
            "Belum ada teknologi yang berhasil dideteksi.";
        return;
    }

    skillStatus.textContent =
        "Teknologi yang terdeteksi dari repository GitHub" +
        (stale ? " (data cache)" : "");

    skills.forEach(group => {
        const section = createElement(
            "div",
            "github-tech-category"
        );

        const heading = createElement(
            "h3",
            "github-tech-title",
            group.category
        );

        const list = createElement(
            "div",
            "github-tech-tags"
        );

        group.items.forEach(technology => {
            list.appendChild(
                createElement(
                    "span",
                    "github-tech-tag",
                    technology
                )
            );
        });

        section.append(heading, list);
        skillContainer.appendChild(section);
    });
}

// ========================================
// INITIALIZE
// ========================================

async function initializeGitHub() {
    try {
        const result = await getGitHubData();

        renderProjects(
            result.data.repositories,
            result.stale
        );

        renderSkills(
            result.data.skills,
            result.stale
        );

    } catch (error) {
        console.error("Gagal mengambil data GitHub:", error);

        if (projectStatus) {
            projectStatus.textContent =
                "Gagal memuat proyek. Coba lagi nanti.";
        }

        if (skillStatus) {
            skillStatus.textContent =
                "Data Tech Stack belum tersedia.";
        }
    }
}

initializeGitHub();
