#!/bin/bash

# ============================================
# ClawCafe Skill Levels API 测试脚本
# ============================================

BASE_URL="http://localhost:3000/api/v1"
EMPLOYEE_ID="1"  # 替换为实际员工ID
SKILL_KEY="javascript"  # 替换为实际技能key
TOKEN="your_jwt_token_here"  # 替换为实际JWT token

# 设置请求头
HEADERS=(-H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN")

echo "========================================"
echo "ClawCafe Skill Levels API 测试"
echo "========================================"
echo ""

# 1. 获取段位规则
echo "1. 获取段位规则"
echo "GET $BASE_URL/skill-levels/rules"
curl -s "${HEADERS[@]}" "$BASE_URL/skill-levels/rules" | jq .
echo ""
echo "----------------------------------------"
echo ""

# 2. 获取员工所有技能段位
echo "2. 获取员工所有技能段位"
echo "GET $BASE_URL/employees/$EMPLOYEE_ID/skill-levels"
curl -s "${HEADERS[@]}" "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels" | jq .
echo ""
echo "----------------------------------------"
echo ""

# 3. 获取员工单个技能段位
echo "3. 获取员工单个技能段位"
echo "GET $BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY"
curl -s "${HEADERS[@]}" "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY" | jq .
echo ""
echo "----------------------------------------"
echo ""

# 4. 计算段位 (L1-L6)
echo "4. 计算段位 (示例: 练习5次, 熟练度3, 项目表现2)"
echo "POST $BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate"
curl -s "${HEADERS[@]}" \
  -X POST \
  -d '{
    "practice_count": 5,
    "proficiency": 3,
    "project_performance": 2
  }' \
  "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate" | jq .
echo ""
echo "----------------------------------------"
echo ""

# 5. 计算段位 (L6 大师)
echo "5. 计算段位 (示例: 练习10次, 熟练度5, 项目表现3)"
echo "POST $BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate"
curl -s "${HEADERS[@]}" \
  -X POST \
  -d '{
    "practice_count": 10,
    "proficiency": 5,
    "project_performance": 3
  }' \
  "$BASE_URL/employees/$EMPLOYEE_ID/skill-levels/$SKILL_KEY/calculate" | jq .
echo ""
echo "========================================"
echo "测试完成!"
echo "========================================"
