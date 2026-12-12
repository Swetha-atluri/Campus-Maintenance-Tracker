const API_URL = "/api/requests";

const STATUS_CONFIG = {
    open: {
        label: "Open",
        icon: "bi-exclamation-circle-fill",
        color: "#f59e0b",
    },
    in_progress: {
        label: "In Progress",
        icon: "bi-arrow-repeat",
        color: "#4f46e5",
    },
    resolved: {
        label: "Resolved",
        icon: "bi-check-circle-fill",
        color: "#16a34a",
    },
};

let allRequests = [];
let isSubmitting = false;
let statusChartInstance = null;
let locationChartInstance = null;

// Initialize frontend after HTML loads
document.addEventListener("DOMContentLoaded", () => {
    const requestForm = document.getElementById("requestForm");
    const searchInput = document.getElementById("searchInput");
    const clearSearchBtn = document.getElementById("clearSearchBtn");
    const statusFilter = document.getElementById("statusFilter");
    const refreshBtn = document.getElementById("refreshBtn");
    const tableBody = document.getElementById("requestTableBody");
    const locationInput = document.getElementById("location");
    const descriptionInput = document.getElementById("description");

    if (!tableBody) {
        console.error("Request table body not found.");
        return;
    }

    initSidebarNavigation();
    initCharCounters();

    // Load requests when dashboard opens
    loadRequests();

    // Submit and clear request form
    if (requestForm) {
        requestForm.addEventListener("submit", submitRequest);
        requestForm.addEventListener("reset", () => {
            const hadInput =
                Boolean(locationInput?.value.trim()) ||
                Boolean(descriptionInput?.value.trim());

            clearAlertMessage("formMessage");
            requestAnimationFrame(updateAllCharCounters);

            if (hadInput) {
                showToast("Form Cleared", "Input fields have been reset.", "info");
            }
        });
    }

    // Search requests + clear search button
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            toggleClearSearchButton();
            filterRequests();
        });
    }

    if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener("click", () => {
            searchInput.value = "";
            toggleClearSearchButton();
            filterRequests();
            searchInput.focus();
        });
    }

    // Filter requests by status
    if (statusFilter) {
        statusFilter.addEventListener("change", filterRequests);
    }

    // Refresh table and analytics
    if (refreshBtn) {
        refreshBtn.addEventListener("click", () => loadRequests(true));
    }

    // Update status using event delegation
    tableBody.addEventListener("change", (event) => {
        if (event.target.classList.contains("status-select")) {
            const id = event.target.dataset.id;
            updateStatus(id, event.target.value, event.target);
        }
    });
});


// Initialize sidebar navigation, scroll-spy, and mobile drawer
function initSidebarNavigation() {
    const sidebar = document.getElementById("sidebar");
    const toggleBtn = document.getElementById("sidebarToggle");
    const closeBtn = document.getElementById("sidebarClose");
    const backdrop = document.getElementById("sidebarBackdrop");
    const navLinks = document.querySelectorAll(".sidebar .nav-link");

    function closeSidebar() {
        if (sidebar) {
            sidebar.classList.remove("open");
        }
        if (backdrop) {
            backdrop.classList.remove("show");
        }
        if (toggleBtn) {
            toggleBtn.setAttribute("aria-expanded", "false");
        }
    }

    function openSidebar() {
        if (sidebar) {
            sidebar.classList.add("open");
        }
        if (backdrop) {
            backdrop.classList.add("show");
        }
        if (toggleBtn) {
            toggleBtn.setAttribute("aria-expanded", "true");
        }
    }

    function setActiveNav(sectionId) {
        navLinks.forEach((link) => {
            link.classList.toggle("active", link.dataset.section === sectionId);
        });
    }

    if (toggleBtn) {
        toggleBtn.addEventListener("click", () => {
            if (sidebar && sidebar.classList.contains("open")) {
                closeSidebar();
            } else {
                openSidebar();
            }
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener("click", closeSidebar);
    }

    if (backdrop) {
        backdrop.addEventListener("click", closeSidebar);
    }

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeSidebar();
        }
    });

    navLinks.forEach((link) => {
        link.addEventListener("click", () => {
            if (link.dataset.section) {
                setActiveNav(link.dataset.section);
            }
            closeSidebar();
        });
    });

    if ("IntersectionObserver" in window) {
        const sections = ["dashboard", "new-request", "requests"]
            .map((id) => document.getElementById(id))
            .filter(Boolean);

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries.find((entry) => entry.isIntersecting);
                if (visible) {
                    setActiveNav(visible.target.id);
                }
            },
            { rootMargin: "-25% 0px -60% 0px", threshold: 0.05 }
        );

        sections.forEach((section) => observer.observe(section));
    }
}


// Initialize form character counters
function initCharCounters() {
    const locationInput = document.getElementById("location");
    const descriptionInput = document.getElementById("description");

    if (locationInput) {
        locationInput.addEventListener("input", updateAllCharCounters);
    }
    if (descriptionInput) {
        descriptionInput.addEventListener("input", updateAllCharCounters);
    }

    updateAllCharCounters();
}


function updateAllCharCounters() {
    updateSingleCounter("location", "locationCharCount", 100);
    updateSingleCounter("description", "descriptionCharCount", 255);
}


function updateSingleCounter(inputId, counterId, maxLen) {
    const input = document.getElementById(inputId);
    const counter = document.getElementById(counterId);
    if (!input || !counter) {
        return;
    }

    const len = input.value.length;
    counter.textContent = `${len} / ${maxLen}`;
    counter.classList.toggle("near-limit", len >= Math.floor(maxLen * 0.85));
}


function toggleClearSearchButton() {
    const searchInput = document.getElementById("searchInput");
    const clearSearchBtn = document.getElementById("clearSearchBtn");
    if (!searchInput || !clearSearchBtn) {
        return;
    }

    clearSearchBtn.classList.toggle("d-none", searchInput.value.length === 0);
}


// Safely parse JSON response even if server returns non-JSON on unexpected failure
async function parseJsonSafe(response) {
    const text = await response.text();
    if (!text) {
        return {};
    }
    try {
        return JSON.parse(text);
    } catch {
        return { error: `Unexpected server response (${response.status})` };
    }
}


// Toggle refresh button loading indicator
function setRefreshLoading(loading) {
    const refreshBtn = document.getElementById("refreshBtn");
    if (!refreshBtn) {
        return;
    }

    refreshBtn.disabled = loading;
    const icon = refreshBtn.querySelector("i");
    if (icon) {
        icon.classList.toggle("spin-icon", loading);
    }
}


// Fetch maintenance requests from backend
async function loadRequests(manualRefresh = false) {
    const tableBody = document.getElementById("requestTableBody");
    const tableMessage = document.getElementById("tableMessage");

    tableBody.innerHTML = `
        <tr>
            <td colspan="5" class="text-center py-5 text-muted">
                <span class="spinner-border spinner-border-sm me-2 text-primary" role="status" aria-hidden="true"></span>
                Loading maintenance requests...
            </td>
        </tr>`;

    if (tableMessage) {
        tableMessage.textContent = "";
    }

    setRefreshLoading(true);

    try {
        const response = await fetch(API_URL, {
            headers: { Accept: "application/json" },
        });
        const data = await parseJsonSafe(response);

        if (!response.ok) {
            throw new Error(data.error || `API Error: ${response.status}`);
        }

        if (!Array.isArray(data)) {
            throw new Error("Invalid API response format.");
        }

        allRequests = data;
        updateDashboard();
        updateCharts();
        filterRequests();
        updateSyncTimestamp();

        if (manualRefresh) {
            showToast("Data Refreshed", `Loaded ${allRequests.length} maintenance request${allRequests.length === 1 ? "" : "s"}.`, "info");
        }
    } catch (error) {
        console.error("Loading error:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="table-state-box">
                        <div class="table-state-icon error">
                            <i class="bi bi-exclamation-triangle-fill"></i>
                        </div>
                        <p class="fw-semibold text-danger mb-1">Unable to load maintenance requests</p>
                        <p class="text-muted small mb-0">${escapeHTML(error.message || "Check that the Flask backend and MySQL database are running.")}</p>
                    </div>
                </td>
            </tr>`;

        if (tableMessage) {
            tableMessage.textContent = "Unable to connect to the server.";
        }
    } finally {
        setRefreshLoading(false);
    }
}


function updateSyncTimestamp() {
    const label = document.getElementById("lastUpdatedLabel");
    if (!label) {
        return;
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    label.textContent = `Synced ${timeStr}`;
}


// Update dashboard KPI statistics from actual database records
function updateDashboard() {
    const total = allRequests.length;
    const openCount = allRequests.filter((r) => r.status === "open").length;
    const progressCount = allRequests.filter((r) => r.status === "in_progress").length;
    const resolvedCount = allRequests.filter((r) => r.status === "resolved").length;

    const toPct = (count) => (total === 0 ? 0 : Math.round((count / total) * 100));

    setText("totalCount", total);
    setText("openCount", openCount);
    setText("progressCount", progressCount);
    setText("resolvedCount", resolvedCount);
    setText("sidebarRequestBadge", total);

    setText("totalShare", total === 1 ? "1 active ticket logged" : `${total} logged tickets`);
    setText("openShare", `${toPct(openCount)}% awaiting triage`);
    setText("progressShare", `${toPct(progressCount)}% actively in repair`);
    setText("resolvedShare", `${toPct(resolvedCount)}% resolution rate`);
    setText("chartResolutionRate", `${toPct(resolvedCount)}%`);
}


function setText(id, value) {
    const el = document.getElementById(id);
    if (el) {
        el.textContent = value;
    }
}


// Update Chart.js analytics visualizations from actual database records
function updateCharts() {
    if (typeof Chart === "undefined") {
        return;
    }

    renderStatusChart();
    renderLocationChart();
}


function renderStatusChart() {
    const canvas = document.getElementById("statusChart");
    const emptyEl = document.getElementById("statusChartEmpty");
    const legendEl = document.getElementById("statusChartLegend");
    const centerLabel = document.querySelector(".doughnut-center-label");

    if (!canvas) {
        return;
    }

    const total = allRequests.length;
    const counts = {
        open: allRequests.filter((r) => r.status === "open").length,
        in_progress: allRequests.filter((r) => r.status === "in_progress").length,
        resolved: allRequests.filter((r) => r.status === "resolved").length,
    };

    if (emptyEl) {
        emptyEl.classList.toggle("d-none", total > 0);
    }
    if (centerLabel) {
        centerLabel.classList.toggle("d-none", total === 0);
    }
    canvas.classList.toggle("d-none", total === 0);

    if (legendEl) {
        legendEl.innerHTML = Object.entries(STATUS_CONFIG)
            .map(([key, cfg]) => `
                <span class="legend-item">
                    <span class="legend-swatch" style="background-color: ${cfg.color};"></span>
                    <span>${cfg.label}: <strong>${counts[key]}</strong></span>
                </span>
            `)
            .join("");
    }

    if (total === 0) {
        if (statusChartInstance) {
            statusChartInstance.destroy();
            statusChartInstance = null;
        }
        return;
    }

    const values = [counts.open, counts.in_progress, counts.resolved];
    const colors = [
        STATUS_CONFIG.open.color,
        STATUS_CONFIG.in_progress.color,
        STATUS_CONFIG.resolved.color,
    ];

    if (statusChartInstance) {
        statusChartInstance.data.datasets[0].data = values;
        statusChartInstance.update();
        return;
    }

    statusChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: ["Open", "In Progress", "Resolved"],
            datasets: [
                {
                    data: values,
                    backgroundColor: colors,
                    borderWidth: 3,
                    borderColor: "#ffffff",
                    hoverOffset: 5,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "72%",
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "#0f172a",
                    padding: 10,
                    cornerRadius: 8,
                },
            },
        },
    });
}


function renderLocationChart() {
    const canvas = document.getElementById("locationChart");
    const emptyEl = document.getElementById("locationChartEmpty");
    if (!canvas) {
        return;
    }

    const total = allRequests.length;
    if (emptyEl) {
        emptyEl.classList.toggle("d-none", total > 0);
    }
    canvas.classList.toggle("d-none", total === 0);

    if (total === 0) {
        if (locationChartInstance) {
            locationChartInstance.destroy();
            locationChartInstance = null;
        }
        return;
    }

    const countsByLocation = new Map();
    allRequests.forEach((req) => {
        const loc = String(req.location || "Unspecified").trim() || "Unspecified";
        countsByLocation.set(loc, (countsByLocation.get(loc) || 0) + 1);
    });

    const sorted = Array.from(countsByLocation.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);

    const labels = sorted.map(([loc]) => (loc.length > 20 ? `${loc.slice(0, 18)}...` : loc));
    const fullLabels = sorted.map(([loc]) => loc);
    const values = sorted.map(([, count]) => count);

    if (locationChartInstance) {
        locationChartInstance.data.labels = labels;
        locationChartInstance.data.datasets[0].data = values;
        locationChartInstance.options.plugins.tooltip.callbacks.title = (items) =>
            fullLabels[items[0].dataIndex] || items[0].label;
        locationChartInstance.update();
        return;
    }

    locationChartInstance = new Chart(canvas, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "Requests",
                    data: values,
                    backgroundColor: "rgba(37, 99, 235, 0.85)",
                    hoverBackgroundColor: "#1d4ed8",
                    borderRadius: 8,
                    maxBarThickness: 42,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "#0f172a",
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        title: (items) => fullLabels[items[0].dataIndex] || items[0].label,
                    },
                },
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: {
                        color: "#475569",
                        font: { size: 11, weight: "600" },
                    },
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0,
                        stepSize: 1,
                        color: "#64748b",
                        font: { size: 11 },
                    },
                    grid: {
                        color: "#f1f5f9",
                    },
                },
            },
        },
    });
}


// Display maintenance requests in the table
function displayRequests(requests) {
    const tableBody = document.getElementById("requestTableBody");
    const tableMessage = document.getElementById("tableMessage");

    if (requests.length === 0) {
        const isUnfilteredEmpty = allRequests.length === 0;
        const emptyTitle = isUnfilteredEmpty
            ? "No maintenance requests yet"
            : "No matching requests found";
        const emptySubtitle = isUnfilteredEmpty
            ? "Use the Create Maintenance Request form above to log your first campus issue."
            : "Try clearing your search query or switching the status filter.";

        tableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    <div class="table-state-box">
                        <div class="table-state-icon">
                            <i class="bi bi-inbox"></i>
                        </div>
                        <p class="fw-semibold text-dark mb-1">${escapeHTML(emptyTitle)}</p>
                        <p class="text-muted small mb-0">${escapeHTML(emptySubtitle)}</p>
                    </div>
                </td>
            </tr>`;

        if (tableMessage) {
            tableMessage.textContent = `Showing 0 of ${allRequests.length} request${allRequests.length === 1 ? "" : "s"}`;
        }
        return;
    }

    tableBody.innerHTML = requests
        .map((req) => {
            const safeStatus = Object.prototype.hasOwnProperty.call(STATUS_CONFIG, req.status)
                ? req.status
                : "open";
            const statusMeta = STATUS_CONFIG[safeStatus];

            return `
                <tr>
                    <td>
                        <span class="request-id-pill">#${escapeHTML(req.request_id)}</span>
                    </td>
                    <td>
                        <span class="location-cell">
                            <i class="bi bi-geo-alt-fill" aria-hidden="true"></i>
                            <span>${escapeHTML(req.location)}</span>
                        </span>
                    </td>
                    <td class="description-cell">${escapeHTML(req.description)}</td>
                    <td>
                        <span class="status-badge status-${escapeHTML(safeStatus)}">
                            <i class="bi ${escapeHTML(statusMeta.icon)}" aria-hidden="true"></i>
                            <span>${escapeHTML(statusMeta.label)}</span>
                        </span>
                    </td>
                    <td>
                        <select
                            class="form-select form-select-sm status-select"
                            data-id="${escapeHTML(req.request_id)}"
                            aria-label="Update status for request ${escapeHTML(req.request_id)}">
                            <option value="open" ${safeStatus === "open" ? "selected" : ""}>
                                Open
                            </option>
                            <option value="in_progress" ${safeStatus === "in_progress" ? "selected" : ""}>
                                In Progress
                            </option>
                            <option value="resolved" ${safeStatus === "resolved" ? "selected" : ""}>
                                Resolved
                            </option>
                        </select>
                    </td>
                </tr>
            `;
        })
        .join("");

    if (tableMessage) {
        tableMessage.textContent = `Showing ${requests.length} of ${allRequests.length} request${allRequests.length === 1 ? "" : "s"}`;
    }
}


// Prevent HTML injection
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[char]);
}


// Show inline alert banner inside a target container
function showAlertMessage(elementId, text, type, spacingClass = "mt-3 mb-0") {
    const container = document.getElementById(elementId);
    if (!container) {
        return;
    }

    const alertClass = type === "success" ? "alert-success" : "alert-danger";
    const iconClass = type === "success" ? "bi-check-circle-fill" : "bi-exclamation-circle-fill";

    container.className = `alert ${alertClass} d-flex align-items-center justify-content-between gap-2 py-2 px-3 ${spacingClass}`;
    container.innerHTML = `
        <div class="d-flex align-items-center gap-2">
            <i class="bi ${iconClass}"></i>
            <span>${escapeHTML(text)}</span>
        </div>
        <button type="button" class="btn-close btn-sm" aria-label="Dismiss message"></button>
    `;

    const dismissBtn = container.querySelector(".btn-close");
    if (dismissBtn) {
        dismissBtn.addEventListener("click", () => clearAlertMessage(elementId, spacingClass));
    }
}


function clearAlertMessage(elementId, spacingClass = "mt-3") {
    const container = document.getElementById(elementId);
    if (!container) {
        return;
    }
    container.className = `${spacingClass} d-none`;
    container.textContent = "";
}


// Show floating SaaS toast confirmation
function showToast(title, message, variant = "success") {
    const container = document.getElementById("toastContainer");
    if (!container) {
        return;
    }

    const iconMap = {
        success: "bi-check-circle-fill text-success",
        danger: "bi-exclamation-octagon-fill text-danger",
        info: "bi-info-circle-fill text-primary",
    };
    const iconClass = iconMap[variant] || iconMap.info;

    const toastEl = document.createElement("div");
    toastEl.className = "toast saas-toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.setAttribute("aria-atomic", "true");
    toastEl.innerHTML = `
        <div class="toast-header border-0 pb-1">
            <i class="bi ${iconClass} me-2"></i>
            <strong class="me-auto">${escapeHTML(title)}</strong>
            <small class="text-muted">Just now</small>
            <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Close"></button>
        </div>
        <div class="toast-body pt-1 text-secondary small">
            ${escapeHTML(message)}
        </div>
    `;

    container.appendChild(toastEl);

    if (typeof bootstrap !== "undefined" && bootstrap.Toast) {
        const toast = new bootstrap.Toast(toastEl, { delay: 3600 });
        toastEl.addEventListener("hidden.bs.toast", () => toastEl.remove());
        toast.show();
    } else {
        toastEl.classList.add("show");
        setTimeout(() => toastEl.remove(), 3600);
    }
}


// Submit new maintenance request
async function submitRequest(event) {
    event.preventDefault();

    if (isSubmitting) {
        return;
    }

    const locationInput = document.getElementById("location");
    const descriptionInput = document.getElementById("description");
    const submitBtn = document.getElementById("submitBtn");

    const location = (locationInput?.value || "").trim();
    const description = (descriptionInput?.value || "").trim();

    if (!location || !description) {
        showAlertMessage("formMessage", "Please enter both campus location and issue description.", "danger");
        return;
    }

    if (location.length > 100) {
        showAlertMessage("formMessage", "Location must not exceed 100 characters.", "danger");
        return;
    }

    if (description.length > 255) {
        showAlertMessage("formMessage", "Description must not exceed 255 characters.", "danger");
        return;
    }

    isSubmitting = true;
    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : "";
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
            <span>Submitting...</span>
        `;
    }

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
            },
            body: JSON.stringify({ location, description }),
        });

        const result = await parseJsonSafe(response);

        if (!response.ok) {
            throw new Error(result.error || "Submission failed.");
        }

        if (locationInput) {
            locationInput.value = "";
        }
        if (descriptionInput) {
            descriptionInput.value = "";
        }
        updateAllCharCounters();

        const successMsg = `Request #${result.request_id} for "${location}" has been logged.`;
        showAlertMessage("formMessage", successMsg, "success");
        showToast("Request Submitted", successMsg, "success");

        await loadRequests();
    } catch (error) {
        const errMsg = error.message || "Unable to submit request.";
        showAlertMessage("formMessage", errMsg, "danger");
        showToast("Submission Failed", errMsg, "danger");
    } finally {
        isSubmitting = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnHtml;
        }
    }
}


// Update maintenance request status
async function updateStatus(id, status, selectElement) {
    if (selectElement) {
        selectElement.disabled = true;
    }

    try {
        const response = await fetch(`${API_URL}/${encodeURIComponent(id)}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
            },
            body: JSON.stringify({ status }),
        });

        const result = await parseJsonSafe(response);

        if (!response.ok) {
            throw new Error(result.error || "Status update failed.");
        }

        const label = STATUS_CONFIG[status]?.label || status;
        const msg = `Request #${id} status updated to ${label}.`;

        showAlertMessage("statusFeedback", msg, "success", "mt-0 mb-3");
        showToast("Status Updated", msg, "success");

        await loadRequests();
    } catch (error) {
        const errMsg = error.message || "Unable to update request status.";
        showAlertMessage("statusFeedback", errMsg, "danger", "mt-0 mb-3");
        showToast("Update Failed", errMsg, "danger");
        await loadRequests();
    }
}


// Search and filter requests
function filterRequests() {
    const search = (document.getElementById("searchInput")?.value || "").trim().toLowerCase();
    const status = document.getElementById("statusFilter")?.value || "";

    const filtered = allRequests.filter((request) => {
        const location = String(request.location || "").toLowerCase();
        const description = String(request.description || "").toLowerCase();
        const matchesSearch = !search || location.includes(search) || description.includes(search);
        const matchesStatus = !status || request.status === status;

        return matchesSearch && matchesStatus;
    });

    displayRequests(filtered);
}
