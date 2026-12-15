# 課程作品集｜EventPilot 與每週作業

本儲存庫收錄長庚大學人工智慧課程作品。評閱期末專案請從 **EventPilot「我想靜靜」** 開始；每週作業入口另列於下方。

## 期末專案｜EventPilot「我想靜靜」

校園活動總召的規劃與檢核助手。可建立活動、輸入時段與預算、安排人力、檢查衝突及缺額，並選用 AI 產生審查建議。鼠米祭與歌唱比賽為示範情境，實際人員與需求須由使用者確認。

1. [開啟線上工作區](https://ting-liu0103.github.io/calm-event-helper/eventpilot-agent/) — 建議先載入鼠米祭模擬，再依序查看活動資料、人力排班、檢查與交接。
2. [使用說明與本機啟動](eventpilot-agent/README.md) — 操作步驟、模型設定、資料匯入匯出與限制。
3. [設計說明](eventpilot-agent/docs/project-design.md) — 使用者、需求、規劃流程與案例來源。
4. [驗證紀錄](eventpilot-agent/docs/validation-v2.md) — 測試情境與結果。
5. [原始碼](eventpilot-agent/) ｜ [自動測試](eventpilot-agent/tests/)

### 評閱時可檢查

- 不輸入金鑰即可操作規則驗算。AI 審查需自行輸入 MercuryAPI 金鑰，請勿提交至 GitHub。
- BGE-M3 用於檢索，Gemma 4 用於說明與建議。排班與金額由程式計算，最後決策由活動負責人確認。
- 模擬人員與班表不代表鼠米祭實際名單。正式使用前須補齊可用時段、技能與各站需求。

## 每週作業

| 週次 | 作品 | 閱讀入口 |
| --- | --- | --- |
| 第 9 週 | EventPilot Playbook 活動企劃知識卡 | [網頁](https://ting-liu0103.github.io/calm-event-helper/eventpilot-playbook/) · [說明與原始碼](eventpilot-playbook/README.md) |
| 第 10 週 | RAG 入門 Wiki 與互動簡報 | [Wiki](https://ting-liu0103.github.io/calm-event-helper/rag-wiki-slides/wiki/) · [簡報](https://ting-liu0103.github.io/calm-event-helper/rag-wiki-slides/slides/) · [作業說明](rag-wiki-slides/README.md) |
| 第 11 週 | 尼尼管家 RAG | [Notebook](hw11-nini-rag/HW11_Nini_RAG_Improved.ipynb) |

## 其他保留版本

[舊版待辦工具](https://ting-liu0103.github.io/calm-event-helper/legacy-task-board.html) 保留供版本追溯。期末專案評閱請使用上方的 EventPilot 工作區。

## 開發與測試

在儲存庫根目錄執行：

```sh
node --test eventpilot-agent/tests/scheduler.test.cjs eventpilot-agent/tests/workspace.test.cjs
python3 eventpilot-agent/start.py
```

本機工作區開啟 http://127.0.0.1:8765 。資料存於目前瀏覽器，可匯出 JSON 備份。切換示範會取代目前工作區資料，請先備份。
