const syntaxHighlight = require("@11ty/eleventy-plugin-syntaxhighlight");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

module.exports = function (eleventyConfig) {
    const externalBlogs = require("./src/_data/externalBlogs.json");

    // Syntax highlighting for code blocks
    eleventyConfig.addPlugin(syntaxHighlight);

    // Copy static assets
    eleventyConfig.addPassthroughCopy("src/css");
    eleventyConfig.addPassthroughCopy("src/js");
    eleventyConfig.addPassthroughCopy("src/robots.txt");
    eleventyConfig.addPassthroughCopy("public");
    eleventyConfig.addPassthroughCopy("CNAME");

    // Add favicons next to bookmark links (downloaded and inlined at build time)
    eleventyConfig.addTransform("bookmark-favicons", async function (content) {
        if (!["/", "/bookmarks/"].includes(this.page.url)) return content;

        const [{ rehype }, { default: rehypeLinkFavicons }] = await Promise.all([
            import("rehype"),
            import("rehype-link-favicons")
        ]);

        const file = await rehype()
            .use(rehypeLinkFavicons, {
                size: 16,
                filter: (link) => String(link.properties.className ?? "").includes("bookmark-link")
            })
            .process(content);

        return String(file);
    });

    // Cache-busting hash for static assets
    eleventyConfig.addFilter("assetHash", (assetPath) => {
        try {
            const relativePath = String(assetPath).replace(/^\/+/, "");
            const file = fs.readFileSync(path.join(__dirname, "src", relativePath));
            return crypto.createHash("sha256").update(file).digest("hex").slice(0, 10);
        } catch (error) {
            return "1";
        }
    });

    // Date formatting filter
    eleventyConfig.addFilter("dateFormat", (dateObj) => {
        return new Date(dateObj).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    });

    // Year filter
    eleventyConfig.addFilter("year", () => new Date().getFullYear());

    // ISO date filter
    eleventyConfig.addFilter("toISOString", (dateObj) => {
        return new Date(dateObj).toISOString();
    });

    // Absolute URL filter for OG images
    eleventyConfig.addFilter("absoluteUrl", (url) => {
        if (!url) return url;
        if (/^https?:\/\//i.test(url) || url.startsWith("//")) return url;
        return `https://fahdashour.com${url}`;
    });

    // Blog posts collection
    eleventyConfig.addCollection("posts", function (collectionApi) {
        return collectionApi.getFilteredByGlob("src/blog/*.md").sort((a, b) => {
            return new Date(b.data.date) - new Date(a.data.date);
        });
    });

    // Devlog posts collection
    eleventyConfig.addCollection("devlogs", function (collectionApi) {
        return collectionApi.getFilteredByGlob("src/devlog/*.md").sort((a, b) => {
            return new Date(b.data.date) - new Date(a.data.date);
        });
    });

    eleventyConfig.addCollection("allDevlogPosts", function (collectionApi) {
        const localPosts = collectionApi.getFilteredByGlob("src/devlog/*.md").map((post) => ({
            url: post.url,
            data: {
                ...post.data,
                external: false
            }
        }));

        return [...localPosts].sort((a, b) => {
            const dateA = a.data.date ? new Date(a.data.date) : null;
            const dateB = b.data.date ? new Date(b.data.date) : null;

            if (dateA && dateB) {
                return dateB - dateA;
            }

            if (dateA) {
                return -1;
            }

            if (dateB) {
                return 1;
            }

            return 0;
        });
    });

    eleventyConfig.addCollection("allBlogPosts", function (collectionApi) {
        const localPosts = collectionApi.getFilteredByGlob("src/blog/*.md").map((post) => ({
            url: post.url,
            data: {
                ...post.data,
                external: false
            }
        }));

        const externalPosts = externalBlogs.map((post, index) => ({
            url: post.url,
            data: {
                ...post,
                external: true,
                tags: post.tags || [],
                sortOrder: post.sortOrder ?? index
            }
        }));

        return [...localPosts, ...externalPosts].sort((a, b) => {
            const dateA = a.data.date ? new Date(a.data.date) : null;
            const dateB = b.data.date ? new Date(b.data.date) : null;

            if (dateA && dateB) {
                return dateB - dateA;
            }

            if (dateA) {
                return -1;
            }

            if (dateB) {
                return 1;
            }

            return a.data.sortOrder - b.data.sortOrder;
        });
    });

    return {
        dir: {
            input: "src",
            output: "_site",
            includes: "_includes",
            data: "_data"
        },
        markdownTemplateEngine: "njk",
        htmlTemplateEngine: "njk"
    };
};
