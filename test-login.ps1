$body = @{email="admin@clawcafe.com"; password="password123"} | ConvertTo-Json
try {
    $response = Invoke-RestMethod -Uri "http://localhost:3000/api/v1/auth/login" -Method POST -ContentType "application/json" -Body $body
    Write-Host "Token: $($response.data.token)"
    $response.data.token | Out-File -FilePath "auth-token.txt" -Encoding utf8
} catch {
    Write-Host $_.Exception.Message
}