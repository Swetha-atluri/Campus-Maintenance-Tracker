# Campus Maintenance Tracker

## Project Description
Campus Maintenance Tracker is a beginner-level REST API project developed using Python, Flask, and MySQL. It helps colleges manage maintenance complaints such as broken fans, damaged desks, and lights that are not working.

The application allows users to create maintenance requests, view all requests, filter requests based on their status, and update the status as repairs progress.

## Technologies Used
- Python
- Flask
- MySQL
- MySQL Connector
- Postman
- Git and GitHub

## Database Details

**Database Name:** `campus_maintenance`

**Table Name:** `maintenance_requests`

| Column Name | Data Type | Description |
|---|---|---|
| request_id | INT | Unique request ID |
| location | VARCHAR(100) | Maintenance issue location |
| description | VARCHAR(255) | Issue description |
| status | VARCHAR(20) | Current request status |

## API Endpoints

| HTTP Method | Endpoint | Description |
|---|---|---|
| POST | `/requests` | Create a new maintenance request |
| GET | `/requests` | Retrieve all requests |
| GET | `/requests?status=open` | Retrieve requests by status |
| PATCH | `/requests/<request_id>/status` | Update request status |

## Allowed Request Statuses
- `open` – Complaint registered.
- `in_progress` – Repair is in progress.
- `resolved` – Complaint has been resolved.

## HTTP Status Codes
- `200` – Successful request.
- `201` – Resource created successfully.
- `400` – Invalid request or input.
- `404` – Maintenance request not found.

## Project Structure

```text
Campus-Maintenance-Tracker/
│
├── app.py
├── schema.sql
├── requirements.txt
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project Folder

```bash
cd Campus-Maintenance-Tracker
```

### 3. Create a Virtual Environment

```bash
python -m venv venv
```

### 4. Activate the Virtual Environment

```bash
venv\Scripts\activate
```

### 5. Install Dependencies

```bash
pip install -r requirements.txt
```

### 6. Create the MySQL Database

Execute the SQL statements in `schema.sql` using MySQL Workbench.

### 7. Configure Database Connection

Configure your local MySQL username, password, and database details in the Flask application. Do not upload passwords or other credentials to GitHub.

### 8. Run the Flask Application

```bash
python -m flask --app app run
```

The application runs locally at:

`http://127.0.0.1:5000`

## API Testing

Use Postman to test the following operations:

1. Create maintenance requests.
2. Retrieve all maintenance requests.
3. Filter requests by status.
4. Update maintenance request status.
5. Test invalid inputs and missing request IDs.

## Expected Outcome

The system provides a simple way to manage campus maintenance complaints, track repair progress, and store complaint records permanently in a MySQL database.