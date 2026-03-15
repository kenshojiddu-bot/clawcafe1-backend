# API测试脚本
$token = Get-Content -Path "auth-token.txt" -Raw
token = $token.Trim()

$baseUrl = "http://localhost:3000/api/v1"
$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type" = "application/json"
}

$results = @()

function Test-API {
    param(
        [string]$Name,
        [string]$Method,
        [string]$Endpoint,
        [hashtable]$Body = $null
    )
    
    $url = "$baseUrl$Endpoint"
    $startTime = Get-Date
    
    try {
        $params = @{
            Uri = $url
            Method = $Method
            Headers = $headers
            TimeoutSec = 10
        }
        
        if ($Body -and $Method -eq "POST") {
            $params.Body = ($Body | ConvertTo-Json)
        }
        
        $response = Invoke-RestMethod @params
        
        $endTime = Get-Date
        $duration = ($endTime - $startTime).TotalMilliseconds
        
        return [PSCustomObject]@{
            Test = $Name
            Method = $Method
            Endpoint = $Endpoint
            Status = "PASS"
            StatusCode = 200
            ResponseTime = "{0:F0}ms" -f $duration
            Error = ""
            Response = $response | ConvertTo-Json -Depth 3 -Compress
        }
    } catch {
        $endTime = Get-Date
        $duration = ($endTime - $startTime).TotalMilliseconds
        
        $statusCode = if ($_.Exception.Response) { $_.Exception.Response.StatusCode.value__ } else { 0 }
        $errorMsg = $_.Exception.Message
        
        return [PSCustomObject]@{
            Test = $Name
            Method = $Method
            Endpoint = $Endpoint
            Status = "FAIL"
            StatusCode = $statusCode
            ResponseTime = "{0:F0}ms" -f $duration
            Error = $errorMsg
            Response = ""
        }
    }
}

Write-Host "========================================"
Write-Host "  ClawCafe API Test Start"
Write-Host "========================================"
Write-Host ""

# Test 1: Get skill level rules
Write-Host "Test 1: Get skill level rules..."
$results += Test-API -Name "Get skill level rules" -Method "GET" -Endpoint "/skill-levels/rules"

# Test 2: Get employee skills
Write-Host "Test 2: Get employee skills..."
$results += Test-API -Name "Get employee skills" -Method "GET" -Endpoint "/employees/1/skills"

# Test 3: Get employee learning paths
Write-Host "Test 3: Get employee learning paths..."
$results += Test-API -Name "Get employee learning paths" -Method "GET" -Endpoint "/employees/1/learning-paths"

# Test 4: Get single skill level
Write-Host "Test 4: Get single skill level..."
$results += Test-API -Name "Get single skill level" -Method "GET" -Endpoint "/employees/1/skill-levels/react_component_design"

# Test 5: Calculate level
Write-Host "Test 5: Calculate level..."
$results += Test-API -Name "Calculate level" -Method "POST" -Endpoint "/employees/1/skill-levels/react_component_design/calculate"

# Test 6: Record practice
Write-Host "Test 6: Record practice..."
$results += Test-API -Name "Record practice" -Method "POST" -Endpoint "/employees/1/skills/react_component_design/practice"

Write-Host ""
Write-Host "========================================"
Write-Host "  Test Results Summary"
Write-Host "========================================"
Write-Host ""

$results | Format-Table -Property Test, Method, Status, StatusCode, ResponseTime -AutoSize

$passCount = ($results | Where-Object { $_.Status -eq "PASS" }).Count
$failCount = ($results | Where-Object { $_.Status -eq "FAIL" }).Count

Write-Host ""
Write-Host "Total: $($results.Count) tests"
Write-Host "Passed: $passCount"
Write-Host "Failed: $failCount"
Write-Host ""

# Detailed output
Write-Host "========================================"
Write-Host "  Detailed Responses"
Write-Host "========================================"
Write-Host ""

foreach ($result in $results) {
    Write-Host "----------------------------------------"
    Write-Host "Test: $($result.Test)"
    Write-Host "Endpoint: $($result.Method) $($result.Endpoint)"
    Write-Host "Status: $($result.Status) ($($result.StatusCode))"
    Write-Host "Response Time: $($result.ResponseTime)"
    if ($result.Error) {
        Write-Host "Error: $($result.Error)"
    }
    if ($result.Response) {
        Write-Host "Response: $($result.Response)"
    }
    Write-Host ""
}

# Save results to file
$results | Export-Csv -Path "api-test-results.csv" -NoTypeInformation -Encoding UTF8
Write-Host "Results saved to api-test-results.csv"
