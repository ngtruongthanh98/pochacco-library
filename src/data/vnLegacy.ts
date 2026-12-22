/**
 * Chữ Việt gõ bằng phông cũ TCVN3 (.VnTime…): PDF đời trước 2005 thường mã hóa kiểu này, bóc chữ ra thành "gi¸ trÞ".
 * Mỗi ký tự lạ ứng với đúng một chữ Việt nên đổi ngược được.
 */
const FROM = '¡¢£¤¥¦§' + '¨©ª«¬\u00ad®' + 'µ¶·¸¹' + '»¼½¾Æ' + 'ÇÈÉÊË' + 'ÌÎÏÐÑ' + 'ÒÓÔÕÖ' + '×ØÜÝÞ' + 'ßáâãä' + 'åæçèé' + 'êëìíî' + 'ïñòóô' + 'õö÷øù' + 'úûüýþ'
const TO = 'ĂÂÊÔƠƯĐ' + 'ăâêôơưđ' + 'àảãáạ' + 'ằẳẵắặ' + 'ầẩẫấậ' + 'èẻẽéẹ' + 'ềểễếệ' + 'ìỉĩíị' + 'òỏõóọ' + 'ồổỗốộ' + 'ờởỡớợ' + 'ùủũúụ' + 'ừửữứự' + 'ỳỷỹýỵ'
const MAP = new Map([...FROM].map((c, i) => [c, TO[i]]))
MAP.set('\u03bc', 'à') // PDF.js trả chữ µ dưới dạng mu Hy Lạp

/** Ký tự chỉ có trong chữ Việt Unicode, không thể sinh ra từ TCVN3. */
const UNICODE_VI = /[\u0102\u0103\u0110\u0111\u01a0\u01a1\u01af\u01b0\u1ea0-\u1ef9]/g
/** Ký hiệu gần như không đứng trong văn bản thường, trừ khi là TCVN3. */
const LEGACY = /[®¬«ª©¨¸¹¶·µ\u03bc¾»¼½Æ×ØÜÞßÐ§]/g

export const isLegacyVi = (text: string): boolean => {
  const old = text.match(LEGACY)?.length ?? 0
  return old >= 4 && old > (text.match(UNICODE_VI)?.length ?? 0) * 2
}

/** Dấu trừ dài đứng cạnh chữ cái là chữ "ư" bị PDF ghi sai mã ("t− b¶n"). */
const L = 'A-Za-z' + FROM.replace(/[-\\\]^]/g, '\\$&') + '\u03bc'
const MINUS = new RegExp(`(?<=[${L}])\u2212|\u2212(?=[${L}])`, 'g')

export const fromTcvn3 = (text: string): string => text.replace(MINUS, 'ư').replace(/[^\x00-\x7f]/g, (c) => MAP.get(c) ?? c)

/** Các vần "ươ" đứng cuối hoặc trước i, n, p, t cũng là vần hợp lệ khi mất "ư" (ngời, vờn), nên phải kê từng chữ hay gặp. */
const LOST = new Map(
  'ngời:người dới:dưới mời:mười cời:cười cỡi:cưỡi lới:lưới lỡi:lưỡi rỡi:rưỡi tơi:tươi ngơi:ngươi lời:lười vờn:vườn mợn:mượn sờn:sườn lợt:lượt vợt:vượt trợt:trượt cớp:cướp bớm:bướm gơm:gươm gơng:gương'
    .split(' ')
    .map((x) => x.split(':') as [string, string]),
)
LOST.delete('lời') // "lời" thường gặp hơn "lười"
const ONSET = /^(ngh|ng|nh|ch|th|tr|ph|kh|gi|[bcdđghklmnrstvx])([a-z]*)$/

/** Vài PDF ghi chữ "ư" bằng dấu nối ẩn nên khi bóc ra bị mất: "thơng", "t bản", "nh vậy". Điền lại theo quy tắc vần. */
export function repairLostU(text: string): string {
  const broken = text.match(/(?<![uưUƯ])[ơờớởỡợ](?:ng|c)(?!\p{L})/gu)?.length ?? 0
  const good = text.match(/ư/g)?.length ?? 0
  if (broken < 30 || good > broken) return text
  return text.replace(/\b([Ll])u (?=thông|hành|trữ|động|vong|ý|huỳnh)/g, '$1ưu ').replace(/\p{L}+/gu, (w, at: number, all: string) => {
    const low = w.toLowerCase()
    const same = (r: string) => (w[0] === low[0] ? r : w === w.toUpperCase() && w.length > 1 ? r.toUpperCase() : r[0].toUpperCase() + r.slice(1))
    if (/(?<![uư])[ơờớởỡợ](?:ng|c|u)$/.test(low)) return same(low.replace(/(?<![uư])([ơờớởỡợ])/, 'ư$1'))
    const whole = LOST.get(low)
    if (whole) return same(whole)
    // Chữ không có nguyên âm nào: "t", "nh", "chng" là "tư", "như", "chưng"; chữ viết tắt có dấu chấm ("t.II") thì để yên.
    if (!/[aeiouyăâêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/.test(low) && all[at + w.length] !== '.' && all[at - 1] !== '.') {
      const m = low.match(ONSET)
      if (m && w === low.replace(/^./, w[0]) && /^(|ng|n|t|c|i|u|a)$/.test(m[2]) && low.length <= 5) return same(`${m[1]}ư${m[2]}`)
    }
    return w
  })
}
