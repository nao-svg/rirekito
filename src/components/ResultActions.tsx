import { PARTNER_READY } from "@/data/partners";

interface Props {
  onConsult: () => void;
  onSelf: () => void;
}

// 結果画面の2つの行き先。提携先の会社名はここでは出さず、申し込みフォームで伝える
export default function ResultActions({ onConsult, onSelf }: Props) {
  return (
    <div className="space-y-3">
      {PARTNER_READY && (
        <button
          type="button"
          onClick={onConsult}
          className="w-full bg-blue-600 text-white px-4 py-4 rounded-2xl hover:bg-blue-700 transition shadow-md"
        >
          <span className="block font-bold text-lg">プロに無料で相談する</span>
          <span className="block text-xs text-blue-100 mt-1">自己PRも求人も一緒に考えます</span>
        </button>
      )}
      <button
        type="button"
        onClick={onSelf}
        className="w-full border border-gray-300 bg-white text-gray-700 px-4 py-3 rounded-2xl font-medium hover:bg-gray-50 transition"
      >
        自分で履歴書を作る
      </button>
    </div>
  );
}
