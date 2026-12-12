const API_URL = "/api/requests";

const STATUS_LABELS = {
    open: "Open",
    in_progress: "In Progress",
    resolved: "Resolved",
};

let allRequests = [];
let isSubmitting = false;

// Initialize frontend after HTML loads
document.addEventListener("DOMContentLoaded", () => {
    const requestForm = document.getElementById("requestForm");
    const searchInput = document.getElementById("searchInput");
    const statusFilter = document.getElementById("statusFilter");
    const refreshBtn = document.getElementById("refreshBtn");
    const tableBody = document.getElementById("requestTableBody");

    if (!tableBody) {
        console.error("Request table body not found.");
        return;
    }

    initSidebarNavigation();

    // Load requests when dashboard opens
    loadRequests();

    // Submit new request without refreshing page
    if (requestForm) {
        requestForm.addEventListener("submit", submitRequest);
        requestForm.addEventListener("reset", () => {
            clearAlertMessage("formMessage");
        });
    }

    // Search and filter requests
    if (searchInput) {
        searchInput.addEventListener("input", filterRequests);
    }

    if (statusFilter) {
        statusFilter.addEventListener("change", filterRequests);
    }

    if (refreshBtn) {
        refreshBtn.addEventListener("click", () => loadRequests());
    }

    // Update status using event delegation
    tableBody.addEventListener("change", (event) => {
        if (event.target.classList.contains("status-select")) {
            const id = event.target.dataset.id;
            updateStatus(id, event.target.value, event.target);
        }
    });
});


// Initialize desktop active link highlight and mobile sidebar drawer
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

    navLinks.forEach((link) => {
        link.addEventListener("click", () => {
            navLinks.forEach((item) => item.classList.remove("active"));
            link.classList.add("active");
            closeSidebar();
        });
    });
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
async function loadRequests() {
    const tableBody = document.getElementById("requestTableBody");
    const tableMessage = document.getElementById("tableMessage");

    tableBody.innerHTML = `
        <tr>
            <td colspan="5" class="text-center py-4 text-muted">
                <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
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
        filterRequests();
    } catch (error) {
        console.error("Loading error:", error);

        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="text-danger text-center py-4">
                    <i class="bi bi-exclamation-triangle me-1"></i>
                    ${escapeHTML(error.message || "Unable to load maintenance requests.")}
                </td>
            </tr>`;

        if (tableMessage) {
            tableMessage.textContent = "Unable to connect to the server.";
        }
    } finally {
        setRefreshLoading(false);
    }
}


// Update dashboard statistics from actual database records
function updateDashboard() {
    const totalEl = document.getElementById("totalCount");
    const openEl = document.getElementById("openCount");
    const progressEl = document.getElementById("progressCount");
    const resolvedEl = document.getElementById("resolvedCount");

    const openCount = allRequests.filter((r) => r.status === "open").length;
    const progressCount = allRequests.filter((r) => r.status === "in_progress").length;
    const resolvedCount = allRequests.filter((r) => r.status === "resolved").length;

    if (totalEl) {
        totalEl.textContent = allRequests.length;
    }
    if (openEl) {
        openEl.textContent = openCount;
    }
    if (progressEl) {
        progressEl.textContent = progressCount;
    }
    if (resolvedEl) {
        resolvedEl.textContent = resolvedCount;
    }
}


// Display maintenance requests in the table
function displayRequests(requests) {
    const tableBody = document.getElementById("requestTableBody");
    const tableMessage = document.getElementById("tableMessage");

    if (requests.length === 0) {
        const emptyText =
            allRequests.length === 0
                ? "No maintenance requests found. Submit a new request above to get started."
                : "No maintenance requests match your current search or status filter.";

        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center py-4 text-muted">
                    <i class="bi bi-inbox me-1"></i>
                    ${escapeHTML(emptyText)}
                </td>
            </tr>`;

        if (tableMessage) {
            tableMessage.textContent = `Showing 0 of ${allRequests.length} request${allRequests.length === 1 ? "" : "s"}`;
        }
        return;
    }

    tableBody.innerHTML = requests
        .map((req) => {
            const safeStatus = Object.prototype.hasOwnProperty.call(STATUS_LABELS, req.status)
                ? req.status
                : "open";
            const statusLabel = STATUS_LABELS[safeStatus];

            return `
                <tr>
                    <td>
                        <span class="request-id-pill">#${escapeHTML(req.request_id)}</span>
                    </td>
                    <td class="fw-semibold">${escapeHTML(req.location)}</td>
                    <td>${escapeHTML(req.description)}</td>
                    <td>
                        <span class="status-badge status-${escapeHTML(safeStatus)}">
                            ${escapeHTML(statusLabel)}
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


// Show alert banner inside a target container
function showAlertMessage(elementId, text, type, spacingClass = "mt-3 mb-0") {
    const container = document.getElementById(elementId);
    if (!container) {
        return;
    }

    const alertClass = type === "success" ? "alert-success" : "alert-danger";
    const iconClass = type === "success" ? "bi-check-circle-fill" : "bi-exclamation-circle-fill";

    container.className = `alert ${alertClass} d-flex align-items-center gap-2 py-2 px-3 ${spacingClass}`;
    container.innerHTML = `<i class="bi ${iconClass}"></i><span>${escapeHTML(text)}</span>`;
}


function clearAlertMessage(elementId) {
    const container = document.getElementById(elementId);
    if (!container) {
        return;
    }
    container.className = "mt-3 d-none";
    container.textContent = "";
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
        showAlertMessage("formMessage", "Please enter both location and issue description.", "danger");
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
    if (submitBtn) {
        submitBtn.disabled = true;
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

        document.getElementById("requestForm").reset();
        showAlertMessage(
            "formMessage",
            `Request #${result.request_id} submitted successfully!`,
            "success"
        );

        await loadRequests();
    } catch (error) {
        showAlertMessage("formMessage", error.message || "Unable to submit request.", "danger");
    } finally {
        isSubmitting = false;
        if (submitBtn) {
            submitBtn.disabled = false;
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

        const label = STATUS_LABELS[status] || status;
        showAlertMessage(
            "statusFeedback",
            `Request #${id} status updated to ${label}.`,
            "success",
            "mt-0 mb-3"
        );

        await loadRequests();
    } catch (error) {
        showAlertMessage(
            "statusFeedback",
            error.message || "Unable to update request status.",
            "danger",
            "mt-0 mb-3"
        );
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
