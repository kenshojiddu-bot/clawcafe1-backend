# ============================================
# ClawCafe Skill Levels API 测试脚本 (PowerShell)
# ============================================

$BASE_URL = "http://localhost:3000/api/v1"
$EMPLOYEE_ID = "1"  # 替换为实际员工ID
$SKILL_KEY = "javascript"  # 替换为实际技能key
$TOKEN = "your_jwt_token_here"  # 替换为实际JWT token

# 设置请求头
$headers = @{
    "Content-Type" = "application/json"
    "Authorization" = "Bearer $TOKEN"
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "ClawCafe Skill Levels API 测试" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# 1. 获取段位规则
Write-Host "1. 获取段位规则" -ForegroundColor Yellow
Write-Host "GET $BASE_URL/skill-levels/rules"
try {
    $response = Invoke-RestMethod -Uri "$BASE_URL/skill-levels/rules" -Headers $headers -Method GET
    $response | ConvertTo-Json -Depth 10
} catch {
    Write-Host "错误: $_" -ForegroundColor Red
}
Write-Host ""
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host ""

# 2. 获取员工所有技能段位
Write-Host "2. 获取员工所有技能段位" -ForegroundColor Yellow
Write-Host "GET $BASE_URL/employees/$EMPLOYEE_ID/skill-levels"
try {
    $response = Invoke-RestMethod -Uri "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels" -Headers $headers -Method GET
    $response | ConvertTo-Json -Depth 10
} catch {
    Write-Host "错误: $_" -ForegroundColor Red
}
Write-Host ""
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host ""

# 3. 获取员工单个技能段位
Write-Host "3. 获取员工单个技能段位" -ForegroundColor Yellow
Write-Host "GET $BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY"
try {
    $response = Invoke-RestMethod -Uri "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY" -Headers $headers -Method GET
    $response | ConvertTo-Json -Depth 10
} catch {
    Write-Host "错误: $_" -ForegroundColor Red
}
Write-Host ""
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host ""

# 4. 计算段位 (L1-L6)
Write-Host "4. 计算段位 (示例: 练习5次, 熟练度3, 项目表现2)" -ForegroundColor Yellow
Write-Host "POST $BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate"
$body = @{
    practice_count = 5
    proficiency = 3
    project_performance = 2
} | ConvertTo-Json
try {
    $response = Invoke-RestMethod -Uri "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate" -Headers $headers -Method POST -Body $body
    $response | ConvertTo-Json -Depth 10
} catch {
    Write-Host "错误: $_" -ForegroundColor Red
}
Write-Host ""
Write-Host "----------------------------------------" -ForegroundColor Gray
Write-Host ""

# 5. 计算段位 (L6 大师)
Write-Host "5. 计算段位 (示例: 练习10次, 熟练度5, 项目表现3)" -ForegroundColor Yellow
Write-Host "POST $BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate"
$body = @{
    practice_count = 10
    proficiency = 5
    project_performance = 3
} | ConvertTo-Json
try {
    $response = Invoke-RestMethod -Uri "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate" -Headers $headers -Method POST -Body $body
    $response | ConvertTo-Json -Depth 10
} catch {
    Write-Host "错误: $_" -ForegroundColor Red
}
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "测试完成!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
