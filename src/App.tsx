import React, { useEffect, useMemo, useState } from "react";
import { initializeApp, getApps } from "firebase/app";
import {
  addDoc,
  collection,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";

type CellKey =
  | "drDate"
  | "drDetails"
  | "drDisc"
  | "cashDr"
  | "bankDr"
  | "crDate"
  | "crDetails"
  | "crDisc"
  | "cashCr"
  | "bankCr";

type EntryRow = {
  drDate: string;
  drDetails: string;
  drDisc: string;
  cashDr: string;
  bankDr: string;
  crDate: string;
  crDetails: string;
  crDisc: string;
  cashCr: string;
  bankCr: string;
  wrongCell?: CellKey;
};

type Round = {
  title: string;
  isDemo?: boolean;
  points: number;
  transactions: string[];
  rows: EntryRow[];
  answer: string;
};

type AnswerRecord = {
  selectedRow: number;
  selectedCell: CellKey;
  isCorrect: boolean;
};

type PendingSelection = {
  row: number;
  cell: CellKey;
};

type ScoreRow = {
  id: string;
  name: string;
  score: number;
};

const CELL_KEYS: CellKey[] = [
  "drDate",
  "drDetails",
  "drDisc",
  "cashDr",
  "bankDr",
  "crDate",
  "crDetails",
  "crDisc",
  "cashCr",
  "bankCr",
];

const firebaseConfig = {
  apiKey: "AIzaSyAZoyOhWnehIaw_Gyz0Hx1kFAQ6HncXs",
  authDomain: "three-columns-cashbook.firebaseapp.com",
  projectId: "three-columns-cashbook",
  storageBucket: "three-columns-cashbook.firebasestorage.app",
  messagingSenderId: "31001459856",
  appId: "1:31001459856:web:f938991d09850cdc552c15",
};

function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}

const rounds: Round[] = [
  {
  title: "示範題",
  isDemo: true,
  points: 0,
  transactions: [
    "以下各項交易均發生於2026年4月。",
    "4月1日：承上月結餘，現金$100，銀行存款$2,000。",
    "4月5日：以現金支付購貨款$500。",
    "4月7日：現金銷貨$600。",
    "4月9日：以現金支付運費$150。",
    "4月10日：現金銷貨$800。",
    "4月15日：把現金$400存入銀行。",
    "4月18日：收到張先生支票$1,960，並給予銷貨折扣$40。",
    "4月25日：以銀行存款支付陳先生$1,470，並獲得購貨折扣$30。",
  ],
  answer:
    "正確答案為4月18日借方的「現金 1,960」一格。收到支票時，應記入銀行存款借方，不應記入現金借方。4月15日把現金$400存入銀行屬內部轉帳，應同時記入借方銀行存款及貸方現金。",
  rows: [
    {
      drDate: "4/1",
      drDetails: "餘額",
      drDisc: "",
      cashDr: "100",
      bankDr: "2,000",
      crDate: "4/5",
      crDetails: "購貨",
      crDisc: "",
      cashCr: "500",
      bankCr: "",
    },
    {
      drDate: "4/7",
      drDetails: "銷貨",
      drDisc: "",
      cashDr: "600",
      bankDr: "",
      crDate: "4/9",
      crDetails: "運費",
      crDisc: "",
      cashCr: "150",
      bankCr: "",
    },
    {
  drDate: "4/10",
  drDetails: "銷貨",
  drDisc: "",
  cashDr: "800",
  bankDr: "",
  crDate: "",
  crDetails: "",
  crDisc: "",
  cashCr: "",
  bankCr: "",
},
    {
      drDate: "4/15",
      drDetails: "現金",
      drDisc: "",
      cashDr: "",
      bankDr: "400",
      crDate: "4/15",
      crDetails: "銀行存款",
      crDisc: "",
      cashCr: "400",
      bankCr: "",
    },
    {
      drDate: "4/18",
      drDetails: "應收帳款－張先生",
      drDisc: "40",
      cashDr: "1,960",
      bankDr: "",
      crDate: "4/25",
      crDetails: "應付帳款－陳先生",
      crDisc: "30",
      cashCr: "",
      bankCr: "1,470",
      wrongCell: "cashDr",
    },
  ],
},
  {
    title: "第一題",
    points: 20,
    transactions: [
      "以下各項交易均發生於2026年4月。",
      "4月1日：承上月結餘，現金$200，銀行存款$3,000。",
      "4月3日：以銀行存款支付薪金$900。",
      "4月5日：現金銷貨$700。",
      "4月6日：以現金支付雜費$90。",
      "4月9日：以現金支付運費$60。",
      "4月12日：以銀行存款支付李先生$980，並獲得購貨折扣$20。",
      "4月18日：現金銷貨$540。",
      "4月22日：以銀行存款支付租金$450。",
    ],
    answer:
      "正確答案為4月12日貸方的「購貨折扣 20」一格。貸方的應付貨款－李先生及銀行存款$980均屬正確，唯一錯誤在於漏記購貨折扣。",
    rows: [
      {
        drDate: "4/1",
        drDetails: "餘額",
        drDisc: "",
        cashDr: "200",
        bankDr: "3,000",
        crDate: "4/3",
        crDetails: "薪金",
        crDisc: "",
        cashCr: "",
        bankCr: "900",
      },
      {
        drDate: "4/5",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "700",
        bankDr: "",
        crDate: "4/6",
        crDetails: "雜費",
        crDisc: "",
        cashCr: "90",
        bankCr: "",
      },
      {
        drDate: "",
        drDetails: "",
        drDisc: "",
        cashDr: "",
        bankDr: "",
        crDate: "4/10",
        crDetails: "運費",
        crDisc: "",
        cashCr: "60",
        bankCr: "",
      },
      {
        drDate: "",
        drDetails: "",
        drDisc: "",
        cashDr: "",
        bankDr: "",
        crDate: "4/12",
        crDetails: "應付貨款－李先生",
        crDisc: "",
        cashCr: "",
        bankCr: "980",
        wrongCell: "crDisc",
      },
      {
        drDate: "4/18",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "540",
        bankDr: "",
        crDate: "4/22",
        crDetails: "租金",
        crDisc: "",
        cashCr: "",
        bankCr: "450",
      },
    ],
  },
  {
    title: "第二題",
    points: 20,
    transactions: [
      "以下各項交易均發生於2026年4月。",
      "4月1日：承上月結餘，現金$500，銀行存款$2,200。",
      "4月4日：以現金購貨$300。",
      "4月7日：現金銷貨$650。",
      "4月8日：以現金支付運費$120。",
      "4月15日：從銀行提取現金$400。",
      "4月18日：以現金支付雜費$75。",
      "4月21日：現金銷貨$550。",
      "4月25日：以銀行存款支付租金$600。",
    ],
    answer:
      "正確銀碼為$400，而非$75。",
    rows: [
      {
        drDate: "4/1",
        drDetails: "餘額",
        drDisc: "",
        cashDr: "500",
        bankDr: "2,200",
        crDate: "4/4",
        crDetails: "購貨",
        crDisc: "",
        cashCr: "300",
        bankCr: "",
      },
      {
        drDate: "4/7",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "650",
        bankDr: "",
        crDate: "4/8",
        crDetails: "運費",
        crDisc: "",
        cashCr: "120",
        bankCr: "",
      },
      {
        drDate: "4/15",
        drDetails: "銀行存款",
        drDisc: "",
        cashDr: "400",
        bankDr: "",
        crDate: "4/15",
        crDetails: "現金",
        crDisc: "",
        cashCr: "",
        bankCr: "75",
        wrongCell: "bankCr",
      },
      {
        drDate: "",
        drDetails: "",
        drDisc: "",
        cashDr: "",
        bankDr: "",
        crDate: "4/18",
        crDetails: "雜費",
        crDisc: "",
        cashCr: "75",
        bankCr: "",
      },
      {
        drDate: "4/21",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "550",
        bankDr: "",
        crDate: "4/25",
        crDetails: "租金",
        crDisc: "",
        cashCr: "",
        bankCr: "600",
      },
    ],
  },
  {
    title: "第三題",
    points: 20,
    transactions: [
      "以下各項交易均發生於2026年4月。",
      "4月1日：承上月結餘，現金$300，銀行存款$1,800。",
      "4月4日：以銀行存款支付租金$600。",
      "4月6日：現金銷貨$420。",
      "4月7日：以現金支付雜費$70。",
      "4月10日：向供應商A公司賒購貨物$1000。",
      "4月12日：現金銷貨$260。",
      "4月13日：以現金支付運費$90。",
      "4月18日：收到陳小姐支票$1,470，並給予銷貨折扣$30。",
    ],
    answer:
      "正確答案為4月10日貸方的「現金 1,000」一格。賒購交易不應記入現金簿。",
    rows: [
      {
        drDate: "4/1",
        drDetails: "餘額",
        drDisc: "",
        cashDr: "300",
        bankDr: "1,800",
        crDate: "4/4",
        crDetails: "租金",
        crDisc: "",
        cashCr: "",
        bankCr: "600",
      },
      {
        drDate: "4/6",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "420",
        bankDr: "",
        crDate: "4/7",
        crDetails: "雜費",
        crDisc: "",
        cashCr: "70",
        bankCr: "",
      },
      {
        drDate: "",
        drDetails: "",
        drDisc: "",
        cashDr: "",
        bankDr: "",
        crDate: "4/10",
        crDetails: "應付帳款- A公司",
        crDisc: "",
        cashCr: "1,000",
        bankCr: "",
        wrongCell: "cashCr",
      },
      {
        drDate: "4/12",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "260",
        bankDr: "",
        crDate: "4/13",
        crDetails: "運費",
        crDisc: "",
        cashCr: "90",
        bankCr: "",
      },
      {
        drDate: "4/18",
        drDetails: "應收帳款－陳小姐",
        drDisc: "30",
        cashDr: "",
        bankDr: "1,470",
        crDate: "",
        crDetails: "",
        crDisc: "",
        cashCr: "",
        bankCr: "",
      },
    ],
  },
  {
    title: "第四題",
    points: 20,
    transactions: [
      "以下各項交易均發生於2026年4月。",
      "4月1日：承上月結餘，現金$450，銀行存款$2,500。",
      "4月5日：現金銷貨$700。",
      "4月8日：以銀行存款支付租金$700。",
      "4月10日：現金銷貨$320。",
      "4月12日：以現金支付運費$60。",
      "4月18日：現金銷貨$600。",
      "4月25日：以現金支付雜費$100。",
      "4月28日：收到周小姐的支票$490，並給予銷貨折扣$10。",
      "4月30日：周小姐的支票因文字與數字的金額不同，被銀行拒絕兌現。",
    ],
    answer:
      "交易折扣是提供予時限內還錢的顧客，如出現拒付支票應還原有關分錄，並不計算交易折扣。",
    rows: [
      {
        drDate: "4/1",
        drDetails: "餘額",
        drDisc: "",
        cashDr: "450",
        bankDr: "2,500",
        crDate: "",
        crDetails: "",
        crDisc: "",
        cashCr: "",
        bankCr: "",
      },
      {
        drDate: "4/5",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "700",
        bankDr: "",
        crDate: "4/8",
        crDetails: "租金",
        crDisc: "",
        cashCr: "",
        bankCr: "700",
      },
      {
        drDate: "4/10",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "320",
        bankDr: "",
        crDate: "4/12",
        crDetails: "運費",
        crDisc: "",
        cashCr: "60",
        bankCr: "",
      },
      {
        drDate: "4/18",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "600",
        bankDr: "",
        crDate: "4/25",
        crDetails: "雜費",
        crDisc: "",
        cashCr: "100",
        bankCr: "",
      },
      {
        drDate: "4/28",
        drDetails: "周小姐",
        drDisc: "10",
        cashDr: "",
        bankDr: "490",
        crDate: "4/30",
        crDetails: "周小姐：拒付支票",
        crDisc: "",
        cashCr: "",
        bankCr: "490",
        wrongCell: "bankCr",
      },
    ],
  },
  {
    title: "第五題",
    points: 20,
    transactions: [
      "以下各項交易均發生於2026年4月。",
      "4月1日：承上月結餘，現金$250，銀行存款$2,100。",
      "4月4日：向B公司以現金支付應付貨款$450。",
      "4月6日：現金銷貨$540。",
      "4月7日：以現金支付運費$100。",
      "4月12日：以銀行存款支付電話費$150。",
      "4月15日：現金銷貨$800。",
      "4月20日：以銀行存款支付周先生$490，並獲得購貨折扣$10。",
      "4月25日：收到何先生支票$980，並給予銷貨折扣$50。",
    ],
    answer:
      "正確答案為4月25日借方的「銀行 980」一格。扣除銷貨折扣後，正確金額應為$960。",
    rows: [
      {
        drDate: "4/1",
        drDetails: "餘額",
        drDisc: "",
        cashDr: "250",
        bankDr: "2,100",
        crDate: "4/4",
        crDetails: "應付貨款-B公司",
        crDisc: "",
        cashCr: "450",
        bankCr: "",
      },
      {
        drDate: "4/6",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "540",
        bankDr: "",
        crDate: "4/7",
        crDetails: "運費",
        crDisc: "",
        cashCr: "100",
        bankCr: "",
      },
      {
        drDate: "",
        drDetails: "",
        drDisc: "",
        cashDr: "",
        bankDr: "",
        crDate: "4/12",
        crDetails: "電話費",
        crDisc: "",
        cashCr: "",
        bankCr: "150",
      },
      {
        drDate: "4/15",
        drDetails: "銷貨",
        drDisc: "",
        cashDr: "800",
        bankDr: "",
        crDate: "4/20",
        crDetails: "應付貨款－周先生",
        crDisc: "10",
        cashCr: "",
        bankCr: "490",
      },
      {
        drDate: "4/25",
        drDetails: "應收貨款－何先生",
        drDisc: "50",
        cashDr: "",
        bankDr: "980",
        crDate: "",
        crDetails: "",
        crDisc: "",
        cashCr: "",
        bankCr: "",
        wrongCell: "bankDr",
      },
    ],
  },
];

function getCellStyle(
  row: EntryRow,
  rowIndex: number,
  key: CellKey,
  selected: AnswerRecord | null,
  showAnswer: boolean,
  pendingSelection: PendingSelection | null
): React.CSSProperties {
  const style: React.CSSProperties = {
    border: "1px solid #000",
    padding: "4px 4px",
    fontSize: 12,
    textAlign: ["drDate", "drDetails", "crDate", "crDetails"].includes(key)
      ? "left"
      : "center",
    background: "#fff",
    cursor: selected ? "default" : "pointer",
    whiteSpace: "nowrap",
    minWidth: 54,
  };

  if (
    !selected &&
    pendingSelection &&
    pendingSelection.row === rowIndex &&
    pendingSelection.cell === key
  ) {
    style.background = "#bfdbfe";
    style.border = "2px solid #2563eb";
    return style;
  }

  if (!showAnswer) {
    if (
      selected &&
      selected.selectedRow === rowIndex &&
      selected.selectedCell === key
    ) {
      style.background = selected.isCorrect ? "#bbf7d0" : "#fecaca";
    }
    return style;
  }

  if (row.wrongCell === key) {
    style.background = "#86efac";
    style.fontWeight = 700;
  } else if (
    selected &&
    selected.selectedRow === rowIndex &&
    selected.selectedCell === key &&
    !selected.isCorrect
  ) {
    style.background = "#fecaca";
  }

  return style;
}

export default function App() {
  const [studentName, setStudentName] = useState("");
  const [submittedResults, setSubmittedResults] = useState<ScoreRow[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState<AnswerRecord | null>(null);
  const [pendingSelection, setPendingSelection] =
    useState<PendingSelection | null>(null);
  const [showAnswer, setShowAnswer] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [scores, setScores] = useState<number[]>(Array(rounds.length).fill(0));
  const [firebaseError, setFirebaseError] = useState("");
  const [saving, setSaving] = useState(false);

  const round = rounds[roundIndex];
  const totalScore = useMemo(
    () => scores.slice(1).reduce((sum, value) => sum + value, 0),
    [scores]
  );
  const finishedAllFormal =
    roundIndex === rounds.length - 1 && currentAnswer !== null;

  useEffect(() => {
    if (!isFirebaseConfigured()) return;

    try {
      const app =
        getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
      const db = getFirestore(app);
      const q = query(
        collection(db, "cashbook_scores"),
        orderBy("score", "desc")
      );

      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const rows: ScoreRow[] = snapshot.docs.map((snap) => {
            const data = snap.data() as {
              name?: string;
              score?: number;
            };
            return {
              id: snap.id,
              name: data.name ?? "未命名",
              score: data.score ?? 0,
            };
          });
          setSubmittedResults(rows);
          setFirebaseError("");
        },
        (error) => {
          setFirebaseError(error.message);
        }
      );

      return () => unsubscribe();
    } catch (error) {
      setFirebaseError(
        error instanceof Error ? error.message : "Firebase 初始化失敗"
      );
    }
  }, []);

  async function handleSubmitResult() {
    const trimmed = studentName.trim();
    if (!finishedAllFormal || !trimmed || !isFirebaseConfigured()) return;

    try {
      setSaving(true);
      const app =
        getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
      const db = getFirestore(app);

      await addDoc(collection(db, "cashbook_scores"), {
        name: trimmed,
        score: totalScore,
        createdAt: serverTimestamp(),
      });

      setFirebaseError("");
    } catch (error) {
      setFirebaseError(
        error instanceof Error ? error.message : "上傳成績失敗"
      );
    } finally {
      setSaving(false);
    }
  }

  function handleCellClick(rowIndex: number, key: CellKey) {
    if (currentAnswer !== null) return;
    setPendingSelection({ row: rowIndex, cell: key });
    setFeedback("");
  }

  function handleConfirm() {
    if (!pendingSelection || currentAnswer !== null) return;

    const correct =
      round.rows[pendingSelection.row].wrongCell === pendingSelection.cell;

    setCurrentAnswer({
      selectedRow: pendingSelection.row,
      selectedCell: pendingSelection.cell,
      isCorrect: correct,
    });

    setFeedback(correct ? "✅ 正確" : "❌ 錯誤");

    if (!round.isDemo) {
      setScores((prev) => {
        const next = [...prev];
        next[roundIndex] = correct ? round.points : 0;
        return next;
      });
    }

    setTimeout(() => setShowAnswer(true), 350);
  }

  function handleNext() {
    if (currentAnswer === null) return;

    if (roundIndex < rounds.length - 1) {
      setRoundIndex((value) => value + 1);
      setCurrentAnswer(null);
      setPendingSelection(null);
      setShowAnswer(false);
      setFeedback("");
    }
  }

  return (
    <div
      style={{
        maxWidth: 1400,
        margin: "0 auto",
        padding: 16,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          border: "1px solid #ddd",
          borderRadius: 10,
          padding: 12,
          background: "#fff",
          marginBottom: 12,
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 8 }}>學生資料</div>
        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <label htmlFor="student-name" style={{ fontSize: 14 }}>
            姓名：
          </label>
          <input
            id="student-name"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="請輸入學生姓名"
            style={{
              padding: "8px 10px",
              border: "1px solid #999",
              borderRadius: 8,
              minWidth: 220,
              fontSize: 14,
            }}
          />
        </div>
        {!isFirebaseConfigured() && (
          <div style={{ marginTop: 8, fontSize: 13, color: "#b45309" }}>
            尚未填入 Firebase 設定，因此目前只能在本裝置遊玩，未能上傳或同步排行榜。
          </div>
        )}
        {firebaseError && (
          <div style={{ marginTop: 8, fontSize: 13, color: "#b91c1c" }}>
            Firebase 錯誤：{firebaseError}
          </div>
        )}
      </div>

      <h1 style={{ fontSize: 28, marginBottom: 8 }}>
        三欄現金簿錯誤辨識練習
      </h1>
      <div style={{ marginBottom: 10, color: "#475569", fontSize: 14 }}>
        本練習包括一題示範題及五題正式題。請選擇一個你認為錯誤的儲存格。
      </div>
      <div
        style={{ marginBottom: 14, display: "flex", gap: 8, flexWrap: "wrap" }}
      >
        <span
          style={{
            border: "1px solid #999",
            borderRadius: 999,
            padding: "4px 10px",
            fontSize: 13,
          }}
        >
          {round.isDemo ? "示範題" : `正式題 ${roundIndex} / 5`}
        </span>
        {!round.isDemo && (
          <span
            style={{
              border: "1px solid #999",
              borderRadius: 999,
              padding: "4px 10px",
              fontSize: 13,
            }}
          >
            本題分值：{round.points}分
          </span>
        )}
      </div>

      <div
        style={{
          border: "1px solid #ddd",
          borderRadius: 10,
          padding: 10,
          background: "#f8fafc",
          marginBottom: 12,
        }}
      >
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
          {round.title}
        </div>
        <div style={{ display: "grid", gap: 5 }}>
          {round.transactions.map((item, index) => (
            <div
              key={index}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                padding: "6px 8px",
                background: "#fff",
                fontSize: 13,
                lineHeight: 1.4,
              }}
            >
              {item}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          border: "2px solid #000",
          background: "#fff",
          overflowX: "auto",
        }}
      >
        <div
          style={{
            textAlign: "center",
            fontSize: 26,
            padding: "6px 0",
            borderBottom: "2px solid #000",
            letterSpacing: "0.2em",
          }}
        >
          現金簿
        </div>
        <table
          style={{
            width: "100%",
            minWidth: 1080,
            borderCollapse: "collapse",
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr>
              <th
                colSpan={5}
                style={{
                  borderRight: "2px solid #000",
                  borderBottom: "2px solid #000",
                  padding: 6,
                  fontSize: 18,
                }}
              >
                借方
              </th>
              <th
                colSpan={5}
                style={{
                  borderBottom: "2px solid #000",
                  padding: 6,
                  fontSize: 18,
                }}
              >
                貸方
              </th>
            </tr>
            <tr>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                日期
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                摘要
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                銷貨折扣
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                現金
              </th>
              <th
                style={{
                  border: "1px solid #000",
                  borderRight: "2px solid #000",
                  padding: 4,
                  fontSize: 12,
                }}
              >
                銀行存款
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                日期
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                摘要
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                購貨折扣
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                現金
              </th>
              <th style={{ border: "1px solid #000", padding: 4, fontSize: 12 }}>
                銀行存款
              </th>
            </tr>
          </thead>
          <tbody>
            {round.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {CELL_KEYS.map((key, index) => {
                  const style = getCellStyle(
                    row,
                    rowIndex,
                    key,
                    currentAnswer,
                    showAnswer,
                    pendingSelection
                  );
                  if (index === 4) {
                    style.borderRight = "2px solid #000";
                  }
                  return (
                    <td
                      key={String(key)}
                      style={style}
                      onClick={() => handleCellClick(rowIndex, key)}
                    >
                      {row[key] as string}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div
        style={{
          marginTop: 12,
          border: "1px solid #e5e7eb",
          borderRadius: 10,
          padding: 10,
          background: "#fff",
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 6 }}>即時回饋</div>
        <div>
          {feedback ||
            (pendingSelection
              ? `已選取：第 ${pendingSelection.row + 1} 行，儲存格 ${pendingSelection.cell}`
              : "請先選擇一個你認為錯誤的儲存格，然後按「確定」。")}
        </div>
        {showAnswer && (
          <div style={{ marginTop: 8, color: "#15803d", fontSize: 14 }}>
            {round.answer}
          </div>
        )}
      </div>

      {finishedAllFormal && (
        <div
          style={{
            marginTop: 12,
            border: "2px solid #15803d",
            borderRadius: 10,
            padding: 12,
            background: "#f0fdf4",
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 20, marginBottom: 6 }}>
            作答結果
          </div>
          <div style={{ fontSize: 16, marginBottom: 4 }}>
            五題總分：{totalScore} / 100
          </div>
          <div style={{ fontSize: 14, marginBottom: 10 }}>
            各題得分：{scores.slice(1).join("、")}
          </div>
          <button
            onClick={handleSubmitResult}
            disabled={!studentName.trim() || saving || !isFirebaseConfigured()}
            style={{
              padding: "8px 12px",
              border: "1px solid #000",
              borderRadius: 8,
              background:
                !studentName.trim() || saving || !isFirebaseConfigured()
                  ? "#d4d4d4"
                  : "#000",
              color: "#fff",
              cursor:
                !studentName.trim() || saving || !isFirebaseConfigured()
                  ? "not-allowed"
                  : "pointer",
            }}
          >
            {saving ? "上傳中..." : "上傳成績"}
          </button>
        </div>
      )}

      {submittedResults.length > 0 && (
        <div
          style={{
            marginTop: 12,
            border: "1px solid #ddd",
            borderRadius: 10,
            padding: 12,
            background: "#fff",
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8 }}>
            排行榜
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th
                  style={{ border: "1px solid #000", padding: 6, textAlign: "left" }}
                >
                  排名
                </th>
                <th
                  style={{ border: "1px solid #000", padding: 6, textAlign: "left" }}
                >
                  姓名
                </th>
                <th
                  style={{ border: "1px solid #000", padding: 6, textAlign: "left" }}
                >
                  總分
                </th>
              </tr>
            </thead>
            <tbody>
              {submittedResults.map((item, index) => (
                <tr key={item.id}>
                  <td style={{ border: "1px solid #000", padding: 6 }}>
                    {index + 1}
                  </td>
                  <td style={{ border: "1px solid #000", padding: 6 }}>
                    {item.name}
                  </td>
                  <td style={{ border: "1px solid #000", padding: 6 }}>
                    {item.score}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
        <button
          onClick={handleConfirm}
          disabled={!pendingSelection || currentAnswer !== null}
          style={{
            padding: "8px 12px",
            border: "1px solid #000",
            borderRadius: 8,
            background:
              !pendingSelection || currentAnswer !== null ? "#d4d4d4" : "#000",
            color: "#fff",
            cursor:
              !pendingSelection || currentAnswer !== null
                ? "not-allowed"
                : "pointer",
          }}
        >
          確定
        </button>
        <button
          onClick={handleNext}
          disabled={currentAnswer === null}
          style={{
            padding: "8px 12px",
            border: "1px solid #000",
            borderRadius: 8,
            background: currentAnswer === null ? "#d4d4d4" : "#000",
            color: "#fff",
            cursor: currentAnswer === null ? "not-allowed" : "pointer",
          }}
        >
          下一題
        </button>
      </div>
    </div>
  );
}