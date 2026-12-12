# CampusCare: Campus Maintenance Tracker

A full-stack campus maintenance management web application built with **Python (Flask)**, **MySQL**, **HTML5**, **CSS3**, **Bootstrap 5**, and **Vanilla JavaScript**. CampusCare enables campus staff and administrators to submit, monitor, filter, search, and update facility maintenance requests through a responsive dashboard backed by a REST API and MySQL database.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Project Objectives](#project-objectives)
4. [Key Features](#key-features)
5. [Technology Stack](#technology-stack)
6. [Project Architecture](#project-architecture)
7. [Project Folder Structure](#project-folder-structure)
8. [Database Design](#database-design)
9. [API Endpoints](#api-endpoints)
10. [Frontend Functionality](#frontend-functionality)
11. [Installation and Setup](#installation-and-setup)
12. [Environment Configuration](#environment-configuration)
13. [Database Configuration](#database-configuration)
14. [How to Run the Application](#how-to-run-the-application)
15. [Screenshots](#screenshots)
16. [Future Enhancements](#future-enhancements)
17. [Author Information](#author-information)

---

## Project Overview

CampusCare replaces manual registers and scattered complaint logs with a centralized web dashboard. Users can log maintenance issues (such as broken classroom fans, damaged desks, projector faults, or lighting issues), track real-time statistics across open, in-progress, and resolved states, search or filter requests, and update repair statuses without page reloads.

---

## Problem Statement

Educational campuses frequently handle day-to-day maintenance complaints using paper logs, emails, or informal messages. This leads to:

- Lost or duplicated maintenance complaints.
- Lack of visibility into whether an issue is still pending, actively being repaired, or resolved.
- Difficulty searching past issues by campus location or description.
- No live summary of overall campus maintenance workload.

---

## Project Objectives

- Provide an intuitive, responsive dashboard for logging and tracking campus maintenance requests.
- Persist all maintenance records reliably in a MySQL database.
- Expose a clean, validated Flask REST API with appropriate HTTP status codes and JSON error responses.
- Compute dashboard statistics dynamically from live MySQL records.
- Deliver asynchronous frontend updates (create, refresh, search, filter, status update) without full-page reloads.

---

## Key Features

- **Live Dashboard Statistics:** Displays Total Requests, Open Requests, In Progress Requests, and Resolved Requests calculated directly from database records.
- **Create Maintenance Request:** Form with client- and server-side validation for location (max 100 chars) and issue description (max 255 chars), Clear button, duplicate-submit protection, and inline success/error feedback.
- **Status Lifecycle Management:** Update any request's status directly from the table (`Open`, `In Progress`, `Resolved`) via `PATCH` requests.
- **Real-Time Search & Filtering:** Search requests by location or issue description and filter by status (`All Statuses`, `Open`, `In Progress`, `Resolved`).
- **Manual Refresh & State Handling:** Includes a Refresh button with loading indicator, empty-state messaging, and graceful error reporting.
- **Responsive Dashboard UI:** Dark navy sidebar navigation (`Dashboard`, `New Request`, `All Requests`) that adapts into a slide-in drawer on tablet and mobile viewports.

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Backend Framework** | Python 3, Flask |
| **Database** | MySQL (`mysql-connector-python`) |
| **Environment Management** | `python-dotenv` |
| **Frontend Markup & Styling** | HTML5, CSS3, Bootstrap 5.3.3, Bootstrap Icons 1.11.3 |
| **Frontend Logic** | Vanilla JavaScript (`fetch` API) |
| **Version Control** | Git & GitHub |

---

## Project Architecture

CampusCare follows a clean three-tier client–server architecture:

1. **Presentation Layer (`Backend/templates/index.html`, `Backend/static/css/style.css`, `Backend/static/js/script.js`):**
   - Flask serves the single-page dashboard template and static CSS/JS assets.
   - JavaScript communicates asynchronously with `/api/requests` using `fetch` and updates the DOM without reloading the page.
2. **Application & API Layer (`Backend/app.py`, `Backend/routes/request_routes.py`, `Backend/config.py`, `Backend/db.py`):**
   - Flask Blueprint (`request_bp` mounted at `/api`) handles request validation, JSON serialization, error handling, and database orchestration.
3. **Data Layer (MySQL + `schema.sql`):**
   - Stores maintenance records in the `campus_maintenance.maintenance_requests` table using parameterized SQL queries (`%s` placeholders) to prevent SQL injection.

---

## Project Folder Structure

```text
Campus-Maintenance-Tracker/
├── .env.example                    # Safe environment variable template
├── .gitignore                      # Git ignore rules for secrets, venv, and cache files
├── README.md                       # Project documentation
├── requirements.txt                # Python dependencies
├── schema.sql                      # MySQL database and table schema
└── Backend/
    ├── __init__.py
    ├── app.py                      # Flask application entry point and error handlers
    ├── config.py                   # Environment variable loader and Config class
    ├── db.py                       # MySQL connection helper
    ├── routes/
    │   ├── __init__.py
    │   └── request_routes.py       # REST API endpoints (/api/requests...)
    ├── static/
    │   ├── css/
    │   │   └── style.css           # Custom CampusCare dashboard styles
    │   └── js/
    │       └── script.js           # Frontend API calls, filtering, stats, and DOM updates
    └── templates/
        └── index.html              # Responsive Bootstrap 5 dashboard template
```

---

## Database Design

**Database Name:** `campus_maintenance`  
**Table Name:** `maintenance_requests`

| Column Name | Data Type | Constraints | Description |
|---|---|---|---|
| `request_id` | `INT` | `PRIMARY KEY`, `AUTO_INCREMENT` | Unique identifier for each request |
| `location` | `VARCHAR(100)` | `NOT NULL` | Campus room, building, or facility location |
| `description` | `VARCHAR(255)` | `NOT NULL` | Summary of the maintenance issue |
| `status` | `VARCHAR(20)` | `NOT NULL`, `DEFAULT 'open'` | Current workflow status (`open`, `in_progress`, `resolved`) |

### Allowed Maintenance Statuses

- **Open (`open`)**: Newly submitted maintenance complaint awaiting repair.
- **In Progress (`in_progress`)**: Maintenance team is actively working on the issue.
- **Resolved (`resolved`)**: Repair work has been completed and the complaint is closed.

---

## API Endpoints

All API routes are registered under the `/api` prefix.

| Method | Endpoint | Description | Request Body / Query Params | Success Response |
|---|---|---|---|---|
| `GET` | `/api/requests` | Retrieve all maintenance requests (ordered newest first) | Optional `?status=open\|in_progress\|resolved` | `200 OK` – JSON array of request objects |
| `POST` | `/api/requests` | Create a new maintenance request | JSON: `{"location": "...", "description": "..."}` | `201 Created` – JSON confirmation with `request_id` and `request` |
| `PATCH` | `/api/requests/<request_id>/status` | Update the status of an existing request | JSON: `{"status": "open\|in_progress\|resolved"}` | `200 OK` – JSON confirmation with `request_id` and `status` |

### Error Status Codes

- `400 Bad Request` – Missing or invalid JSON body, empty fields, length exceeded (`location > 100` or `description > 255`), or invalid status value.
- `404 Not Found` – Request ID does not exist or unknown `/api/...` route.
- `405 Method Not Allowed` – Unsupported HTTP method on an API endpoint.
- `500 Internal Server Error` – Database connectivity or query execution failure (returned as JSON).

---

## Frontend Functionality

- **Automatic Initialization:** Fetches `GET /api/requests` when the dashboard loads and populates both the statistic cards and table.
- **Dynamic Statistics:** Automatically counts Total, Open, In Progress, and Resolved requests from the returned database records.
- **No-Reload Submissions & Status Updates:** Submits new requests via `POST /api/requests` and updates statuses via `PATCH /api/requests/<id>/status` asynchronously, preventing duplicate creation on browser refresh.
- **Client-Side Search & Status Filtering:** Filters loaded requests in real time by matching location or description text alongside the selected status dropdown.
- **UI States & Security:** Displays loading spinners, empty-state messages, inline success/error alerts, and escapes dynamic HTML values to prevent XSS.

---

## Installation and Setup

Follow these steps on **Windows**:

### 1. Clone the Repository

```powershell
git clone https://github.com/Swetha-atluri/Campus-Maintenance-Tracker.git
cd Campus-Maintenance-Tracker
```

### 2. Create a Virtual Environment

```powershell
python -m venv venv
```

### 3. Activate the Virtual Environment

In **PowerShell**:

```powershell
.\venv\Scripts\Activate.ps1
```

In **Command Prompt (CMD)**:

```cmd
venv\Scripts\activate.bat
```

### 4. Install Python Dependencies

```powershell
pip install -r requirements.txt
```

---

## Environment Configuration

1. Copy `.env.example` to `.env` in the project root:

```powershell
Copy-Item .env.example .env
```

2. Open `.env` and fill in your local MySQL credentials:

```ini
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_actual_mysql_password
DB_NAME=campus_maintenance
```

> **Security Note:** `.env` is listed in `.gitignore` and must never be committed or pushed to GitHub.

---

## Database Configuration

Ensure your MySQL Server is running locally, then execute `schema.sql` using MySQL Workbench or the MySQL CLI:

```powershell
mysql -u root -p < schema.sql
```

This creates the `campus_maintenance` database and the `maintenance_requests` table if they do not already exist, without overwriting existing records.

---

## How to Run the Application

With your virtual environment activated and `.env` + MySQL configured, run one of the following commands from the `Campus-Maintenance-Tracker` root directory:

```powershell
python -m flask --app Backend.app run
```

Or run directly with Python:

```powershell
python Backend\app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000
```

---

## Screenshots

> *Screenshots can be added here once captured from your local running instance.*

- **Dashboard Overview & Statistics Cards:** `[Screenshot Placeholder – Dashboard Overview]`
- **Create Maintenance Request Form:** `[Screenshot Placeholder – New Request Form]`
- **Requests Table, Search & Status Updates:** `[Screenshot Placeholder – Requests Management Table]`
- **Mobile Responsive Navigation View:** `[Screenshot Placeholder – Mobile Drawer View]`

---

## Future Enhancements

- Role-based authentication for students, maintenance staff, and administrators.
- Request priority levels (Low, Medium, High, Urgent) and category tags (Electrical, Plumbing, IT, Furniture).
- Timestamps (`created_at`, `updated_at`) and technician assignment tracking.
- Automated email/SMS notifications on status changes.
- Pagination and CSV/PDF export for maintenance reports.

---

## Author Information

- **Author:** Swetha Atluri
- **GitHub:** [https://github.com/Swetha-atluri](https://github.com/Swetha-atluri)
- **Repository:** [https://github.com/Swetha-atluri/Campus-Maintenance-Tracker](https://github.com/Swetha-atluri/Campus-Maintenance-Tracker)
