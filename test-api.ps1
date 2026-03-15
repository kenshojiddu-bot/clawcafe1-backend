# API测试报告
# 生成时间: 2026-03-13

$baseUrl = "http://localhost:3000/api/v1"
$results = @()

function Test-API {
    param(
        [string]$Name,
        [string]$Method,
        [string]$Endpoint
    )
    
    $url = "$baseUrl$Endpoint"
    $startTime = Get-Date
    
    try {
        if ($Method -eq "GET") {
            $response = Invoke-RestMethod -Uri $url -Method GET -TimeoutSec 10
        } else {
            $response = Invoke-RestMethod -Uri $url -Method POST -TimeoutSec 10
        }
        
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
Write-Host "  ClawCafe API 测试开始"
Write-Host "========================================"
Write-Host ""

# 测试1: 获取段位规则
Write-Host "测试1: 获取段位规则..."
$results += Test-API -Name "获取段位规则" -Method "GET" -Endpoint "/skill-levels/rules"

# 测试2: 获取员工技能列表
Write-Host "测试2: 获取员工技能列表..."
$results += Test-API -Name "获取员工技能列表" -Method "GET" -Endpoint "/employees/1/skills"

# 测试3: 获取员工修炼路径
Write-Host "测试3: 获取员工修炼路径..."
$results += Test-API -Name "获取员工修炼路径" -Method "GET" -Endpoint "/employees/1/learning-paths"

# 测试4: 获取单个技能段位
Write-Host "测试4: 获取单个技能段位..."
$results += Test-API -Name "获取单个技能段位" -Method "GET" -Endpoint "/employees/1/skill-levels/react_component_design"

# 测试5: 计算段位
Write-Host "测试5: 计算段位..."
$results += Test-API -Name "计算段位" -Method "POST" -Endpoint "/employees/1/skill-levels/react_component_design/calculate"

# 测试6: 记录练习
Write-Host "测试6: 记录练习..."
$results += Test-API -Name "记录练习" -Method "POST" -Endpoint "/employees/1/skills/react_component_design/practice"

Write-Host ""
Write-Host "========================================"
Write-Host "  测试结果汇总"
Write-Host "========================================"
Write-Host ""

$results | Format-Table -Property Test, Method, Status, StatusCode, ResponseTime -AutoSize

$passCount = ($results | Where-Object { $_.Status -eq "PASS" }).Count
$failCount = ($results | Where-Object { $_.Status -eq "FAIL" }).Count

Write-Host ""
Write-Host "总计: $($results.Count) 个测试"
Write-Host "通过: $passCount"
Write-Host "失败: $failCount"
Write-Host ""

# 详细输出
Write-Host "========================================"
Write-Host "  详细响应"
Write-Host "========================================"
Write-Host ""

foreach ($result in $results) {
    Write-Host "----------------------------------------"
    Write-Host "测试: $($result.Test)"
    Write-Host "端点: $($result.Method) $($result.Endpoint)"
    Write-Host "状态: $($result.Status) ($($result.StatusCode))"
    Write-Host "响应时间: $($result.ResponseTime)"
    if ($result.Error) {
        Write-Host "错误: $($result.Error)"
    }
    if ($result.Response) {
        Write-Host "响应: $($result.Response)"
    }
    Write-Host ""
}

# 保存结果到文件
$results | Export-Csv -Path "api-test-results.csv" -NoTypeInformation -Encoding UTF8
Write-Host "测试结果已保存到 api-test-results.csv"
