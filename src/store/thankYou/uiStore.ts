// 감사장 에디터 화면 상태 (저장하지 않는 것) — 미리보기에 사진 공유 팝업 띄우기 등
import { create } from 'zustand'

export const useThankYouUiStore = create<{ popupPreview: boolean; setPopupPreview: (v: boolean) => void; buttonPreview: boolean; setButtonPreview: (v: boolean) => void }>((set) => ({
  popupPreview: false,
  setPopupPreview: (popupPreview) => set({ popupPreview }),
  // 발행 탭에서 사진 공유 버튼을 미리보기에 띄움
  buttonPreview: false,
  setButtonPreview: (buttonPreview) => set({ buttonPreview }),
}))
