# Start Backend and Frontend
$currDir = Get-Location

# Open Backend in new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; .\venv\Scripts\activate; python main.py"

# Open Frontend in new window
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host "Game Servers Starting..."
Write-Host "Backend: http://127.0.0.1:8005"
Write-Host "Frontend: http://localhost:5173"
Write-Host "Access on Mobile: http://<YOUR_PC_IP>:5173"
