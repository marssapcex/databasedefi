TẬP 1 — Solana: 8 byte trong heap của bạn, và chiếc validator không còn là của bạn

Seri: Ba lần Solana suýt mất mạng — tập 1/3
Thời lượng dự kiến: 11-12 phút
Ngôn ngữ: tiếng Việt, thuật ngữ kỹ thuật giữ nguyên tiếng Anh
Mức độ: không có nạn nhân, không có thiệt hại. Đây là tập "suýt", và phải nói rõ như vậy ngay từ đầu.

Ghi chú sản xuất: mọi con số về ngày tháng, commit, số dòng trong script đều đã kiểm chứng — xem
src.md, fix.md cùng thư mục. Chỗ nào script nói "tôi đã kiểm tra" thì đúng là đã grep trên GitHub ngày
2026-12-16. Không có đoạn nào hứa hẹn "chạy thử PoC" vì không có state mainnet để chạy.

================================================================================
[00:00-00:50]  HOOK
================================================================================

HÌNH: màn hình đen, một dòng code chạy chậm:

    let region = memory_mapping.region(AccessType::Load, caller_account.vm_data_addr)?;
    let callee_ptr = callee_account.get_data().as_ptr() as u64;
    if region.host_addr.get() != callee_ptr {
        region.host_addr.set(callee_ptr);
    }

THOẠI:

"Ba dòng code này là toàn bộ lỗ hổng. Không có tràn số. Không có reentrancy. Không có oracle bị thao túng.
Chỉ có một câu hỏi: cái địa chỉ `vm_data_addr` kia — ai viết nó?

Câu trả lời là: chương trình đang chạy. Chính chương trình mà bạn vừa deploy. Nó ghi địa chỉ đó vào heap của
nó, và runtime tin địa chỉ đó để quyết định vùng nhớ nào sẽ trỏ vào buffer của tài khoản nào.

Nếu Direct Mapping từng được bật trên mainnet, thì từ một program bình thường — không cần key, không cần
validator — bạn đi thẳng tới stack của tiến trình validator. Đó là RCE trên toàn bộ mạng Solana.

Và đây là chỗ tôi phải nói ngay: **nó chưa từng được bật.** Không có ai bị hack. Đây là tập về một lần suýt,
và về việc tại sao lần suýt đó lại là bài học đắt nhất trong ba tập."

================================================================================
[00:50-02:40]  BỐI CẢNH: DIRECT MAPPING MUỐN MUA GÌ
================================================================================

HÌNH: sơ đồ hai bên. Trái: "trước" — account data copy vào VM, chương trình ghi, copy ngược ra. Phải: "sau" —
một mũi tên thẳng từ VM memory sang AccountSharedData trên host.

THOẠI:

"Mặc định, mỗi lần một program gọi program khác — CPI — runtime copy dữ liệu account vào không gian địa chỉ
của callee, rồi copy ngược ra khi return. Tốn kém, nhưng an toàn: chương trình chỉ nghịch bản copy của nó, và
runtime kiểm tra kết quả ở biên.

Direct Mapping bỏ luôn bước copy. Dữ liệu account nằm trên host, VM nhận một `MemoryRegion` mà `host_addr`
trỏ thẳng vào đó. Đọc từ địa chỉ ảo là đọc từ account. Nhanh, gọn, và tiện cho copy-on-write vì `Arc` không
phải nhân bản gì cả.

Nhưng nó dời luôn biên giới an ninh: bây giờ mỗi lệnh store của chương trình ghi thẳng vào state thật, nên
quyền phải được kiểm tra **theo từng lần truy cập bộ nhớ**. Đó là việc của `MemoryState`: Readable, Writable,
hoặc Cow — writable nhưng phải copy trước khi ghi.

Và toàn bộ thiết kế đó đứng trên đúng một bất biến: **một `MemoryRegion` phải trỏ đúng vào cái account mà nó
nói nó đang trỏ tới.** Mọi thứ khác — quyền đọc ghi, máy trạng thái CoW, phần zeroing capacity dư — chỉ là
sổ sách dựng trên bất biến đó."

================================================================================
[02:40-04:30]  LỖI: ĐỊNH DANH VÙNG NHỚ BẰNG ĐỊA CHỈ DO BÊN NGOÀI ĐƯA
================================================================================

HÌNH: chia đôi màn hình. Trên: `from_account_info` với `translate_type::<&[u8]>` được highlight. Dưới:
`update_caller_account` với `region.host_addr.set(callee_ptr)` được highlight.

THOẠI:

"Khi CPI return, runtime phải cập nhật lại con trỏ host, vì buffer của callee có thể đã dời chỗ — do CoW, do
realloc. Nó tìm vùng nhớ bằng `account_data_region(memory_mapping, caller_account.vm_data_addr, ...)`. Hàm
`region()` trả lời câu hỏi: 'vùng nào **chứa** địa chỉ này'. Đó là truy vấn bao hàm, không phải truy vấn định
danh.

Vậy `vm_data_addr` từ đâu ra? Từ `from_account_info`. Runtime đọc fat pointer `&[u8]` trong `AccountInfo` của
**caller** — nằm trong heap của caller — rồi lấy luôn địa chỉ bên trong nó. Không có bước nào so địa chỉ đó
với việc 'account này, theo sổ của runtime, phải nằm ở đâu'.

Nói cách khác: runtime hỏi chương trình 'nhà mày ở đâu', rồi mở cửa đúng ngôi nhà mà chương trình chỉ.

Cụ thể: chương trình copy fat pointer của account LEVERAGE đè lên `AccountInfo.data` của account SWAP. Runtime
tưởng đang cập nhật vùng nhớ của SWAP, thực ra nó đang cập nhật vùng nhớ của LEVERAGE — và trỏ nó vào buffer
của SWAP.

Ba hệ quả cùng lúc, và cái thứ ba là cái chết người:
một, địa chỉ thì do attacker chọn;
hai, con trỏ host thì do callee quyết định — nên không phải arbitrary write, mà là **hoán đổi danh tính giữa
hai vùng nhớ**;
ba, `vm_addr`, `vm_addr_end` và `len` của vùng bị cướp **không hề đổi**. Vùng nhớ giữ nguyên kích thước cũ."

================================================================================
[04:30-06:30]  EXPLOIT ĐẦU TIÊN — VÀ LÝ DO NÓ CHẾT
================================================================================

HÌNH: code PoC đầu tiên, đoạn `ptr::copy` và `invoke_signed` được highlight.

THOẠI:

"Ý tưởng đầu tiên ai cũng nghĩ ra: trỏ một vùng **ghi được** vào dữ liệu của một account **chỉ đọc**. Token
account chỉ là byte; authority, amount, delegate nằm ở offset cố định. Ghi được vào đó là lấy được tiền.

PoC của Anatomist đúng là như vậy: bật CoW trên LEVERAGE, copy fat pointer sang VICTIM, CPI vào một program
vô hại để kích hoạt đường update, rồi ghi — và lần ghi đó rơi vào buffer của nạn nhân.

Nhưng khi họ pull code mới nhất, PoC chết. Thủ phạm là PR #32649, merge 30 tháng 8 năm 2023: thêm hàm
`update_caller_account_perms()`, chạy sau CPI, tính lại vùng nhớ và **reset `state`** theo đúng quyền mà account
của callee thực sự có. Con trỏ lẫn lộn vẫn còn đó — nhưng quyền dùng nó thì bị tước. Vùng nhớ vừa bị cướp bị
đánh dấu Readable, và lệnh ghi fail."

HÌNH: dừng hình, chữ lớn: "kiểm tra quyền không cứu được nếu kích thước hai bên lệch nhau."

THOẠI:

"Và đây là đoạn hay nhất của cả bài. Họ không cố vượt qua kiểm tra quyền nữa. Họ đổi mục tiêu: thay vì **ghi
đè quyền**, họ **lợi dụng kích thước**.

Ba account: SWAP nhỏ, LEVERAGE lớn, POINTER là cái sẽ thành con trỏ tuỳ ý. Cướp vùng nhớ của LEVERAGE và trỏ
nó vào buffer của SWAP. Vùng nhớ vẫn khai báo kích thước của LEVERAGE — sau khi realloc, tới 10 megabyte,
đúng bằng giới hạn tối đa của account data. Nhưng buffer thật chỉ có 256 byte.

Nên khi chương trình đọc hay ghi quá 256 byte đầu, nó đang đi ra ngoài buffer của SWAP, vào bộ nhớ host — nơi
allocator đặt những thứ khác. Và thứ nằm cạnh buffer account, tất nhiên, là chính mảng `MemoryRegion`.

Đây là một heap overflow cổ điển, chỉ khác là nó xảy ra trong runtime Rust của Solana thay vì trong một game
C của thập niên 90."

================================================================================
[06:30-08:30]  TỪ OOB ĐẾN RCE
================================================================================

HÌNH: 6 bước, mỗi bước một dòng, hiện dần.

THOẠI:

"Sáu bước, và tôi đọc đúng như trong PoC của họ.

Một: bật CoW cho LEVERAGE và SWAP, realloc LEVERAGE về 1 byte cho dễ tính.
Hai: copy fat pointer của LEVERAGE sang SWAP.
Ba: CPI — callee không cần làm gì cả, vì thiệt hại nằm ở đường return.
Bốn: realloc LEVERAGE lên `0xa00000` — 10 MiB — để tạo sai lệch kích thước.
Năm: quét bộ nhớ với một chữ ký bốn số. Bốn hằng số đó là `vm_addr` của các vùng nhớ liên tiếp, và vì layout
VM là cố định cho một transaction, hardcode là hợp lệ.
Sáu: ghi đè `host_addr` của vùng POINTER thành địa chỉ stack của thread — họ tính bằng `(x >> 21) << 21` — và
set state thành writable.

Từ giây phút đó, `accounts[1].data` **chính là** bộ nhớ của thread validator. Đọc là arbitrary read. Ghi là
arbitrary write. Địa chỉ return của chính frame đang chạy nằm trong vùng đó. ROP, rồi code execution.

Không có key nào bị đánh cắp. Không có bridge nào bị exploit. Chỉ là một program bình thường, được gọi bình
thường, và một tiến trình validator không còn là của Solana nữa."

HÌNH: chữ lớn, dòng cuối, để trống 2 giây: "và PoC dừng ở đó."

================================================================================
[08:30-09:50]  ĐÁNH GIÁ THẲNG THẮN — BA ĐIỀU CÙNG ĐÚNG
================================================================================

THOẠI:

"Điều thứ nhất: mức độ thì không có gì để giảm nhẹ. Validator không phải application. Mọi validator chạy cùng
một runtime, nên RCE ở đó không phải 'rút tiền một protocol' — nó là 'cluster là của bạn': ký bằng vote key,
identity key bị lấy, viết lại bank, tắt đồng thuận. Con số 'hơn 9 tỷ USD TVL' trong bài là số tiền mà mạng đang
bảo vệ, không phải số một attacker rút được trong một transaction. Nhưng nó cho thấy quy mô của cái suýt.

Điều thứ hai: nó chưa từng tồn tại trên mainnet. Direct Mapping nằm sau feature gate
`bpf_account_data_direct_mapping`, và gate đó chưa bao giờ được bật. Tôi vừa kiểm tra: trong
`anza-xyz/agave`, file `program-runtime/src/cpi.rs` trên master hiện **không còn một chữ** `direct_mapping` nào.
Code bị xoá, không phải bị vá. Nên nhãn đúng cho entry này là **near miss với hệ quả thảm hoạ**, không phải
'hack'. Ai kể câu chuyện này thành 'Solana bị hack năm 2025' là kể sai.

Điều thứ ba, và đây là chỗ tôi phải nói khác bài gốc. Bài của Anatomist kể: PoC đầu chết vì bản vá permission,
'nhưng lỗ hổng thì chưa được vá', nên họ đi đường khác. Lịch sử công khai nói khác một chút. PR #32649 — đúng
cái PR đó — thêm **cả** `update_caller_account_perms` **và** `check_account_info_pointer`. Hàm thứ hai so
`AccountInfo.data`, `owner`, `key` với `vm_data_addr`, `vm_key_addr`, `vm_owner_addr` mà runtime tự ghi cho
account index đó. Tôi đã đếm: hàm này xuất hiện 0 lần ở commit 28/4/2023, 0 lần ở 28/7/2023, và 11 lần ở commit
20/11/2023 — lần đầu là đúng merge 30/8/2023.

Nghĩa là: trên cây code có bản reset quyền, cái PoC thứ hai **không chạy được**. Bước copy fat pointer sẽ bị
chặn ở `from_account_info` với lỗi `InvalidPointer`, trước khi `host_addr.set()` được thực thi.

Hai khả năng, và tôi không chọn hộ họ: hoặc PoC thứ hai được viết trên cây trước 30/8/2023, hoặc có một cách
vượt `check_account_info_pointer` mà bài không kể. Tôi không reproduce được — không có state mainnet để chạy.
Điều tôi chắc: bản thân lỗ hổng là thật, và cái check đóng nó lại là thật."

================================================================================
[09:50-11:00]  BA BÀI HỌC
================================================================================

HÌNH: ba dòng, hiện lần lượt.

THOẠI:

"Một — thiết kế. Nếu danh tính của một vùng nhớ được suy ra từ dữ liệu mà bên không tin cậy viết được, thì mọi
sổ sách quyền dựng lên trên nó đều vô nghĩa. Attacker chỉ việc chọn quyền nào áp cho con trỏ nào. Fix đúng
không phải làm truy vấn thông minh hơn, mà làm **đầu vào** đáng tin: định danh bằng index, không bằng địa chỉ.

Hai — quy trình. Một bản vá rơi vào đúng vùng code của bạn không phải là bản vá cho bug của bạn. Ở đây nó *tình
cờ* là bản vá cho bug — vì nó được viết để harden một chuyện khác. Cả hai cách đọc đều hợp lý từ diff; chỉ có
thân hàm check mới phân xử được. Bài học không phải 'đừng tin diff', mà là: **đọc thân hàm, đừng đọc tiêu đề
PR.**

Ba — vận hành. Feature gate là thứ đã cứu mạng Solana lần này. Code được merge, được harden hai lần, rồi bị
xoá mà chưa một lần chạy production. Nếu bạn vận hành một chain: biết gate nào đang tắt, và coi code sau gate
đó là code chưa được test — vì nó đúng là như vậy."

THOẠI KẾT:

"Tập sau: quay lại năm 2025, với hai lỗ hổng thật trong chương trình ZK ElGamal — lần này thì có tiền, có
validator phải nâng cấp, và có một chương trình bị tắt hẳn ở epoch 805. Ở tập sau, lỗi chỉ là một dòng thiếu
trong transcript. Cùng một câu hỏi: ai viết cái hash đó."

HÌNH CUỐI: bảng nguồn — `solana-labs/solana@6f88587652` (pre-fix), `@0f417199` (patch), `solana-labs/rbpf@v0.8.0`,
`anatomi.st/blog/2025_06_27_pwning_solana_for_fun_and_profit`. Chữ nhỏ, để 5 giây.

================================================================================
CHECKLIST TRƯỚC KHI QUAY
================================================================================

  - [ ] Câu "chưa từng bật trên mainnet" phải có trong 60 giây đầu, không được để cuối.
  - [ ] Không dùng hình ảnh "Solana bị hack"; dùng chữ "near miss / suýt".
  - [ ] Khi hiện code, luôn kèm commit hash ở góc màn hình: `6f88587652` cho pre-fix, `0f417199` cho patch.
  - [ ] Đoạn correction ở [08:30-09:50] không được cắt khi dựng bản ngắn — đó là phần khác biệt của tập này.
  - [ ] Không nói "chúng tôi đã chạy PoC". Không chạy được, và đã nói rõ vì sao.
