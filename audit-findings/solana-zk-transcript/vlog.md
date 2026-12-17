TẬP 2 — Solana: một dòng thiếu trong transcript, và hai ngày vá lén cả mạng

Seri: Ba lần Solana suýt mất mạng — tập 2/3
Thời lượng dự kiến: 11-12 phút (bản dài; bản ngắn 6 phút cắt [07:30-09:10])
Ngôn ngữ: tiếng Việt, thuật ngữ kỹ thuật giữ nguyên tiếng Anh

Attribution cho đúng, nói ngay trên hình: vụ này do **LonelySloth** báo ngày 16/4/2025. Nếu bạn đọc ở đâu đó
rằng vụ tháng 4 là của suneal_eth / zkSecurity thì chỗ đó nhầm — suneal_eth là vụ tháng 6, tập sau. Cùng một
chương trình, hai lỗi khác nhau, hai người khác nhau.

Ghi chú sản xuất: toàn bộ code hiện trên hình lấy từ bản **trước vá** ở commit `51e2e037`, bản vá ở commit
`8a085eeb`. Không có PoC công khai — phần toán ở [04:30] là tái dựng của chúng tôi, phải ghi rõ trên hình.

================================================================================
[00:00-00:50]  HOOK
================================================================================

HÌNH: hai đoạn code đặt cạnh nhau, khác nhau đúng hai dòng.

    // trước
    let c = transcript.challenge_scalar(b"c");
    let w = transcript.challenge_scalar(b"w"); // w used for batch verification

    // sau
    let c = transcript.challenge_scalar(b"c");
    transcript.append_scalar(b"z", &self.z);
    let w = transcript.challenge_scalar(b"w");

THOẠI:

"Hai đoạn code này là cùng một hàm, cách nhau đúng hai dòng. Dòng được thêm vào là: đưa câu trả lời của prover
vào hash, trước khi lấy con số tiếp theo.

Nghe thì nhỏ. Nhưng trước khi có dòng đó, bất kỳ ai cũng có thể tạo một 'bằng chứng' khẳng định một điều sai —
ví dụ 'số dư của tôi là X' khi nó không phải — và chương trình xác thực của Solana sẽ chấp nhận.

Hậu quả theo đúng câu trong postmortem của Solana: 'mint không giới hạn token, hoặc rút token từ bất kỳ account
nào'.

Ngày 16 tháng 4 năm 2025, một researcher tên LonelySloth gửi báo cáo. Trong 48 giờ, phần lớn stake của Solana đã
nâng cấp bản vá được gửi tay cho từng validator operator. Và không ai bị mất gì — vì không ai khai thác kịp."

================================================================================
[00:50-02:40]  PRIMER: CONFIDENTIAL TRANSFER VÀ LUẬT CỦA FIAT-SHAMIR
================================================================================

HÌNH: sơ đồ Token-2022 ↔ ZK ElGamal Proof. Bên trái: account, mint. Ở giữa: mũi tên "proof". Bên phải: native
program trong validator.

THOẠI:

"Confidential transfer trên Token-2022: số dư là ElGamal ciphertext, số tiền là Pedersen commitment. Mỗi lệnh
làm thay đổi số dư phải mang theo một zero-knowledge proof khẳng định thay đổi đó hợp lệ: ciphertext mã hoá
đúng cái commitment cam kết, số dư mới bằng cũ trừ đi, phí không vượt quá tỷ lệ cấu hình.

Ai xác thực những proof đó? Một **native program** tên là ZK ElGamal Proof — nằm trong chính validator, không
phải một on-chain program có admin key. Đây là chi tiết sẽ quan trọng ở cuối tập.

Các proof này là sigma protocol, được biến thành non-interactive bằng Fiat-Shamir. Prover gửi commitment, nhận
challenge, gửi câu trả lời. Thay vì một verifier thật sự tung xúc xắc, cả hai bên cùng băm transcript để lấy
challenge.

Luật của Fiat-Shamir chỉ có một câu: **transcript phải chứa mọi thứ prover gửi.** Thiếu một thành phần, prover
có thể chọn nó *sau khi* đã biết challenge — và lúc đó protocol không còn là proof của bất cứ thứ gì."

HÌNH: hiện câu đó to, giữ 2 giây.

THOẠI:

"Trong SDK này có thêm một tầng khiến luật đó còn sắc hơn: verify nhiều quan hệ cùng lúc. Vì mỗi phép kiểm tra
là một multiscalar multiplication đắt, họ gộp ba quan hệ thành một phương trình, trộn bằng các trọng số lấy từ
transcript: `w`, rồi `ww = w²`, `www = w³`.

Cách gộp này chuẩn và hợp lý — với một điều kiện: các trọng số đó phải **không đoán được** tại thời điểm
prover chọn câu trả lời. Nếu prover biết `w` trước, ba phương trình biến thành một phương trình, với bao nhiêu
ẩn do prover tự quyết."

================================================================================
[02:40-04:30]  LỖI, TRÊN CODE THẬT
================================================================================

HÌNH: mở `zk-sdk/src/sigma_proofs/zero_ciphertext.rs`, commit `51e2e037`, highlight đúng 4 dòng.

THOẠI:

"Đây là verifier của `ZeroCiphertextProof` — proof khẳng định 'ciphertext này mã hoá số 0'. Bản trước vá.

    transcript.validate_and_append_point(b"Y_P", &self.Y_P)?;
    transcript.append_point(b"Y_D", &self.Y_D);

    let c = transcript.challenge_scalar(b"c");
    let w = transcript.challenge_scalar(b"w");

Hai point `Y` được đưa vào hash. Lấy `c`. Rồi lấy luôn `w` — và **không đưa gì thêm vào hash nữa**.

Nhưng trong proof còn một scalar nữa: `self.z`, câu trả lời của prover. Nó chỉ xuất hiện ở dưới, trong phương
trình cuối:

    &self.z,            // z
    &(-&c),             // -c
    &(-&Scalar::ONE),   // -identity
    &(&w * &self.z),    // w * z

Nghĩa là: trọng số `w` đã bị chốt trước khi `z` tồn tại. Prover biết `w` trước, rồi mới chọn `z`.

Và đây không phải một chỗ. Đây là bảy file, cùng một lỗi:

    zero_ciphertext.rs                          thiếu z
    ciphertext_commitment_equality.rs            thiếu z_s, z_x, z_r
    ciphertext_ciphertext_equality.rs            thiếu z_s, z_x, z_r
    handles_2.rs / handles_3.rs                  thiếu z_r, z_x
    percentage_with_cap.rs                       thiếu z_max, z_x, z_delta, z_claimed
    range_proof/mod.rs                           thiếu a, b của inner product proof

Bảy file, mỗi file hai đến bốn dòng. Cùng một câu: câu trả lời chưa được băm."

================================================================================
[04:30-06:00]  KHAI THÁC: MỘT PHÉP CHIA
================================================================================

HÌNH: bảng trắng. Viết phương trình, gạch, chia.

THOẠI:

"Giờ là phần tôi thích nhất, vì nó không cần exploit code. Chỉ cần một phép chia.

Verifier tính:

    check = z·P − c·H − Y_P + w·z·D − w·c·C − w·Y_D

và đòi nó bằng identity. Trong đó P là public key, C và D là hai phần của ciphertext, Y_P và Y_D là hai point
prover tự gửi, c và w là hai challenge, z là câu trả lời.

Ta muốn `check = 0`. Chuyển vế:

    z·(P + w·D) = c·H + Y_P + w·c·C + w·Y_D
    z = (c·H + Y_P + w·c·C + w·Y_D) · (P + w·D)⁻¹

Đó là phép nghịch đảo trong trường, không phải bài toán discrete log. Nên quy trình là:

một, chọn một ciphertext bất kỳ — kể cả ciphertext mã hoá một số dư thật, khác 0;
hai, chọn `Y_P`, `Y_D` ngẫu nhiên;
ba, tự dựng transcript y như verifier, đọc ra `c` và `w` — bước này chỉ làm được vì transcript dừng trước `z`;
bốn, tính `z` bằng công thức trên;
năm, gửi proof.

Verifier thấy `check` bằng identity. Proof hợp lệ. Và quan hệ 'ciphertext này mã hoá 0' thì không đúng ở đâu cả.

Với các proof ba câu trả lời, cùng một logic: một phương trình, ba ẩn, chọn hai ẩn tuỳ ý và giải ẩn còn lại.
Không cần biết discrete log của bất cứ thứ gì."

HÌNH: chữ nhỏ góc dưới: "tái dựng từ code verifier — không có PoC công khai".

================================================================================
[06:00-07:30]  CHUYỆN GÌ SẼ XẢY RA NẾU KHAI THÁC
================================================================================

THOẠI:

"Postmortem không liệt kê từng instruction bị mở, và tôi cũng không đoán. Câu duy nhất họ đưa ra là câu tôi đọc
lúc đầu: mint token không giới hạn, hoặc rút từ bất kỳ account nào.

Có ba điều chắc chắn, và một điều không.

Chắc chắn một: chỉ ảnh hưởng token của Token-2022 có bật confidential transfer. Tháng 4/2025 tính năng này vẫn
gần như là pilot.

Chắc chắn hai: proof được verify bởi native program trong validator. Nghĩa là không có 'admin key' nào để pause
một mint, không có circuit breaker. Vá nghĩa là **mọi validator phải nâng cấp**.

Chắc chắn ba: công cụ duy nhất có sẵn là tắt cả tính năng. Và đúng sáu mươi ngày sau, họ đã phải làm đúng như
vậy — các bạn xem tập sau.

Điều không chắc: có ai đã thử chưa. Postmortem ghi 'không có khai thác nào được biết', và số tiền là encrypted,
nên chỉ auditor key của mint mới đọc được. Nhưng một số dư phình lên mà không có transfer tương ứng thì vẫn để
lại dấu vết on-chain — và không có dấu vết nào như vậy."

================================================================================
[07:30-09:10]  CÁCH SOLANA PHẢN ỨNG — VÀ TRANH CÃI
================================================================================

HÌNH: timeline dọc.

THOẠI:

"Timeline, đúng như postmortem:

16/4 — LonelySloth gửi báo cáo kèm PoC vào GitHub security advisory của Anza.
17/4, khoảng 18:00 UTC — Solana Foundation và Jito bắt đầu gọi trực tiếp từng validator operator và gửi bản vá
bằng tay. Không công bố, không CVE, không release note.
17/4, khoảng 23:00 UTC — phát hiện cần bản vá thứ hai cho 'một lỗi tương tự ở chỗ khác trong code'.
18/4, khoảng 20:00 UTC — hơn supermajority stake đã adopt.
18/4, 21:01 UTC — thông báo công khai, một message Discord.
2/5 — postmortem.

Ba hãng audit được gọi vào review bản vá: Asymmetric Research, Neodyme, OtterSec."

THOẠI:

"Và đây là chỗ đáng bàn. Cách xử lý này bị chỉ trích: vá lén, gửi tay, và yêu cầu cả mạng tin vào ba hãng audit
mà không ai ở ngoài biết node mình đã vá hay chưa. Phe bảo vệ — Yakovenko và những người khác — nói cách còn
lại là chỉ cho cả thế giới biết chỗ để chĩa exploit, trước khi nó được đóng lại hai ngày.

Tôi không chọn phe. Nhưng tôi muốn nêu một chi tiết ít được nhắc: tính năng này **đã được audit trước đó** — có
báo cáo OtterSec công khai cho đúng SDK này, tháng 11/2023. Nó không tìm ra. Điều đó không nói gì xấu về OtterSec;
nó nói rằng 'hash đủ mọi thứ prover gửi' là loại thuộc tính mà mắt người đọc code rất dễ bỏ qua — vì trước khi
có bản vá, đoạn code đó *trông hoàn toàn bình thường*."

================================================================================
[09:10-10:20]  ĐÁNH GIÁ THẲNG THẮN, VÀ CÁI BẪY CỦA BẢN VÁ THEO MẪU
================================================================================

THOẠI:

"Đánh giá thẳng: đây không phải một vụ hack. Không có tiền mất, không có key bị lấy, không có transaction nào để
trace. Nó là một chiến dịch vá khẩn trong 48 giờ, và là lỗi nặng nhất trong bộ sưu tập này mà chưa từng gây thiệt
hại.

Nhưng có một chi tiết khiến tập này đáng nhớ hơn cả mức độ. Bản vá tháng 4 sửa bảy file theo cùng một mẫu: thêm
`append_scalar` trước khi lấy `w`. Sáu file đủ. File thứ bảy — `percentage_with_cap.rs` — được thêm **bốn** dòng:
`z_max`, `z_x`, `z_delta_real`, `z_claimed`.

Nhưng trong proof đó còn một scalar thứ năm do prover gửi: `c_max_proof`. Nó không tên là `z`, nó không phải
'câu trả lời', nó là nửa challenge mà prover tự tính cho OR-proof. Và nó **không** được đưa vào hash.

Mười tuần sau, một researcher khác tên suneal_eth báo cáo đúng cái thiếu đó, như một lỗ hổng riêng. Lần này
không vá được bằng cách nâng cấp nhanh — lần này phải tắt cả chương trình. Đó là tập 3."

HÌNH: hiện bảng bảy file, dòng `percentage_with_cap.rs` bôi đỏ.

================================================================================
[10:20-11:10]  BA BÀI HỌC
================================================================================

THOẠI:

"Một — luật Fiat-Shamir không có ngoại lệ. Mọi thứ prover gửi, kể cả 'challenge mà prover tự tính', đều phải
vào transcript trước khi lấy challenge kế tiếp. Nếu bạn đang viết hay review một proof system, hãy đếm số field
scalar trong struct proof, rồi đếm số `append_scalar` trong verifier. Hai số phải bằng nhau.

Hai — sửa theo mẫu là cách sửa nguy hiểm. Bản vá đúng cho sáu file, và sai cho file thứ bảy, vì danh sách field
không nằm trong hàm bạn đang sửa — nó nằm trong định nghĩa type. Cái bạn cần liệt kê là struct, không phải diff.

Ba — test đúng cho lớp lỗi này rất rẻ: với một proof hợp lệ, sửa từng scalar một, và khẳng định verify fail.
Field nào sửa mà vẫn pass thì field đó chưa được bám vào transcript. Test này không cần hiểu toán, và nó bắt
được cả lỗi tháng 4 lẫn lỗi tháng 6."

THOẠI KẾT:

"Tập sau: cùng chương trình đó, mười tuần sau. Lỗi chỉ còn là **một** scalar thiếu trong hash — và cách xử lý
là tắt hẳn ZK ElGamal Proof program ở epoch 805. Kèm theo đó là PoC công khai, chạy được bằng một lệnh cargo
test."

HÌNH CUỐI: nguồn — `anza-xyz/agave@51e2e037` (pre-fix), `@8a085eeb` (#5884, backport of #5883),
`solana.com/news/post-mortem-may-2-2025`, `OtterSecZkTokenSdkAudit-2023-11-04.pdf`.

================================================================================
CHECKLIST TRƯỚC KHI QUAY
================================================================================

  - [ ] Attribution: LonelySloth, 16/4/2025. Không được nhầm sang suneal_eth.
  - [ ] Nói rõ "không có PoC công khai" ở [04:30] và trên hình, không chỉ trong lời thoại.
  - [ ] Không được nói "đã khai thác". Postmortem: no known exploit.
  - [ ] Đoạn phê bình vá lén phải có cả hai phe, không chỉ phe chỉ trích.
  - [ ] Kết tập phải dẫn sang `c_max_proof` — đó là cầu nối sang tập 3, không được bỏ.
