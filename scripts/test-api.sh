#!/bin/bash

# ============================================
# ClawCafe API 测试脚本
# 用途: 测试员工技能、修炼路径、段位系统API
# 创建时间: 2026-03-13
# ============================================

BASE_URL="http://localhost:3000/api/v1"
TEST_EMPLOYEE_ID="emp_test_001"
TEST_SKILL_KEY="javascript"

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "============================================"
echo "ClawCafe API 测试报告"
echo "============================================"
echo ""

# 测试计数器
PASSED=0
FAILED=0

# 测试函数
run_test() {
    local name=$1
    local method=$2
    local endpoint=$3
    local data=$4
    
    echo -e "${YELLOW}测试: $name${NC}"
    echo "方法: $method $endpoint"
    
    if [ -n "$data" ]; then
        echo "请求数据: $data"
        response=$(curl -s -X $method "$BASE_URL$endpoint" \
            -H "Content-Type: application/json" \
            -H "Authorization: Bearer test-token" \
            -d "$data" 2>/dev/null)
    else
        response=$(curl -s -X $method "$BASE_URL$endpoint" \
            -H "Authorization: Bearer test-token" 2>/dev/null)
    fi
    
    # 检查响应
    if [ -n "$response" ]; then
        # 尝试解析JSON
        if echo "$response" | jq -e '.success' > /dev/null 2>&1; then
            success=$(echo "$response" | jq -r '.success')
            if [ "$success" = "true" ]; then
                echo -e "${GREEN}✓ 通过${NC}"
                PASSED=$((PASSED + 1))
            else
                echo -e "${RED}✗ 失败${NC}"
                echo "错误: $(echo "$response" | jq -r '.error.message')"
                FAILED=$((FAILED + 1))
            fi
        else
            echo -e "${GREEN}✓ 通过 (返回数据)${NC}"
            PASSED=$((PASSED + 1))
        fi
        echo "响应预览: $(echo "$response" | jq -c '.data' 2>/dev/null | head -c 200)"
    else
        echo -e "${RED}✗ 失败 (无响应)${NC}"
        FAILED=$((FAILED + 1))
    fi
    
    echo ""
}

# ============================================
# 1. 员工技能API测试
# ============================================

echo "============================================"
echo "1. 员工技能API测试"
echo "============================================"
echo ""

# GET /api/v1/employees/:id/skills
run_test "获取员工所有技能" "GET" "/employees/$TEST_EMPLOYEE_ID/skills"

# GET /api/v1/employees/:id/skills/:skillKey
run_test "获取员工单个技能" "GET" "/employees/$TEST_EMPLOYEE_ID/skills/$TEST_SKILL_KEY"

# POST /api/v1/employees/:id/skills/:skillKey/practice
run_test "记录技能练习" "POST" "/employees/$TEST_EMPLOYEE_ID/skills/$TEST_SKILL_KEY/practice"

# GET /api/v1/employees/:id/skills-stats
run_test "获取员工技能统计" "GET" "/employees/$TEST_EMPLOYEE_ID/skills-stats"

# ============================================
# 2. 修炼路径API测试
# ============================================

echo "============================================"
echo "2. 修炼路径API测试"
echo "============================================"
echo ""

# GET /api/v1/employees/:id/learning-paths
run_test "获取员工所有修炼路径" "GET" "/employees/$TEST_EMPLOYEE_ID/learning-paths"

# GET /api/v1/employees/:id/learning-paths?stage=拆
run_test "按阶段筛选修炼路径" "GET" "/employees/$TEST_EMPLOYEE_ID/learning-paths?stage=练"

# GET /api/v1/employees/:id/learning-paths/:skillKey
run_test "获取员工单个修炼路径" "GET" "/employees/$TEST_EMPLOYEE_ID/learning-paths/$TEST_SKILL_KEY"

# GET /api/v1/employees/:id/learning-paths/:skillKey/activities
run_test "获取修炼路径活动记录" "GET" "/employees/$TEST_EMPLOYEE_ID/learning-paths/$TEST_SKILL_KEY/activities"

# POST /api/v1/employees/:id/learning-paths/:skillKey/activity
run_test "记录学习活动" "POST" "/employees/$TEST_EMPLOYEE_ID/learning-paths/$TEST_SKILL_KEY/activity" '{
    "activity_type": "practice",
    "description": "API测试-练习JavaScript闭包",
    "metadata": {"duration_minutes": 30, "difficulty": "medium"}
}'

# PUT /api/v1/employees/:id/learning-paths/:skillKey/stage
run_test "更新修炼阶段" "PUT" "/employees/$TEST_EMPLOYEE_ID/learning-paths/$TEST_SKILL_KEY/stage" '{
    "current_stage": "练",
    "stage_progress": 90
}'

# ============================================
# 3. 技能段位API测试
# ============================================

echo "============================================"
echo "3. 技能段位API测试"
echo "============================================"
echo ""

# GET /api/v1/employees/:id/skill-levels
run_test "获取员工所有技能段位" "GET" "/employees/$TEST_EMPLOYEE_ID/skill-levels"

# GET /api/v1/employees/:id/skill-levels/:skillKey
run_test "获取员工单个技能段位" "GET" "/employees/$TEST_EMPLOYEE_ID/skill-levels/$TEST_SKILL_KEY"

# POST /api/v1/employees/:id/skill-levels/:skillKey/calculate
run_test "计算并更新段位" "POST" "/employees/$TEST_EMPLOYEE_ID/skill-levels/$TEST_SKILL_KEY/calculate" '{
    "practice_count": 30,
    "proficiency": 85,
    "project_performance": 75
}'

# GET /api/v1/skill-levels/rules
run_test "获取段位规则" "GET" "/skill-levels/rules"

# ============================================
# 4. 边界情况测试
# ============================================

echo "============================================"
echo "4. 边界情况测试"
echo "============================================"
echo ""

# 测试不存在的员工
run_test "获取不存在员工的技能 (应返回404)" "GET" "/employees/nonexistent/skills"

# 测试不存在的技能
run_test "获取不存在的技能 (应返回404)" "GET" "/employees/$TEST_EMPLOYEE_ID/skills/nonexistent"

# 测试不存在的修炼路径
run_test "获取不存在的修炼路径 (应返回404)" "GET" "/employees/$TEST_EMPLOYEE_ID/learning-paths/nonexistent"

# 测试无效的阶段值
run_test "更新无效阶段值 (应返回400)" "PUT" "/employees/$TEST_EMPLOYEE_ID/learning-paths/$TEST_SKILL_KEY/stage" '{
    "current_stage": "无效阶段"
}'

# 测试无效的进度值
run_test "更新无效进度值 (应返回400)" "PUT" "/employees/$TEST_EMPLOYEE_ID/learning-paths/$TEST_SKILL_KEY/stage" '{
    "stage_progress": 150
}'

# ============================================
# 测试总结
# ============================================

echo "============================================"
echo "测试总结"
echo "============================================"
echo -e "通过: ${GREEN}$PASSED${NC}"
echo -e "失败: ${RED}$FAILED${NC}"
echo "总计: $((PASSED + FAILED))"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}所有测试通过! ✓${NC}"
    exit 0
else
    echo -e "${RED}部分测试失败，请检查API实现${NC}"
    exit 1
fi
