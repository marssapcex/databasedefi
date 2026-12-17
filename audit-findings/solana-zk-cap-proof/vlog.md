TẬP 3 — Solana: thiếu một scalar trong hash, và cả chương trình bị tắt ở epoch 805

Seri: Ba lần Solana suýt mất mạng — tập 3/3
Thời lượng dự kiến: 10-11 phút
Ngôn ngữ: tiếng Việt, thuật ngữ kỹ thuật giữ nguyên tiếng Anh

Attribution: suneal_eth (ZK Security), báo cáo ngày 10/6/2025, công bố kỹ thuật 26/6/2025. Đây là **lỗi thứ hai**
trong cùng chương trình — lỗi thứ nhất ở tập 2 do LonelySloth báo tháng 4.

Ghi chú sản xuất: code hiện trên hình lấy từ bản **trước vá** `c3509de5`; PoC là PoC công khai
`randomsleep/agave@04a9559` — tức là khác tập 2: lần này có code của người tìm ra, không phải tái dựng.

================================================================================
[00:00-00:50]  HOOK
================================================================================

HÌNH: một dòng code, đặt giữa màn hình:

    transcript.append_scalar(b"c_max_proof", &c_max_proof);

THOẠI:

"Cả tập này là về một dòng. Thêm dòng đó vào, lỗ hổng biến mất. Không có dòng đó, bất kỳ ai cũng có thể tự đặt
phí cho một giao dịch confidential — bằng 0, hoặc bằng bất cứ con số nào họ muốn.

Tháng 6 năm 2025, một researcher tên suneal_eth báo cáo đúng chỗ thiếu này. Chín ngày sau, ZK ElGamal Proof
program — chương trình xác thực toàn bộ zero-knowledge proof của Token-2022 — bị **tắt hoàn toàn** ở epoch 805.
Không phải vá. Tắt.

Và đây là chi tiết tôi kiểm tra được, sẽ nói ở cuối: dòng vá kia **không** nằm trong các bản release 2.x mà
validator được yêu cầu nâng cấp."

================================================================================
[00:50-02:30]  PRIMER: OR-PROOF VÀ CÁI SCALAR KỲ LẠ
================================================================================

HÌNH: hai nhánh OR, mũi tên c = c_max + c_equality.

THOẠI:

"Token-2022 confidential transfer có phí, tính theo basis points của số tiền. Trước khi nhận một giao dịch, chương
trình phải tin rằng phí không vượt quá tỷ lệ đã cấu hình. Bằng chứng cho điều đó là `PercentageWithCapProof`,
và câu nó khẳng định là một phép HOẶC:

    phí = rate × amount
    HOẶC
    phí = max_fee

Sigma protocol chứng minh quan hệ tuyến tính một cách tự nhiên; để chứng minh phép HOẶC phải dùng mẹo
Fiat-Shamir: chạy hai nhánh, một nhánh thật, một nhánh giả lập, và buộc hai challenge cộng lại bằng challenge
của verifier.

Trong code này, prover gửi `c_max_proof`. Verifier lấy `c` từ transcript rồi tính:

    c_equality = c − c_max_proof

nên `c_max_proof + c_equality = c` luôn đúng. Đó là cách chuẩn. Và `c_max_proof` vì thế là một scalar **do
prover chọn**.

Nó cũng xuất hiện trực tiếp trong phương trình cuối, với hai hệ số riêng: `c_max_proof` và `−c_max_proof·m`.

Luật Fiat-Shamir nói: cái gì mà phương trình cuối phụ thuộc vào, thì phải vào hash trước. `c_max_proof` là đúng
cái đó."

================================================================================
[02:30-04:00]  LỖI, TRÊN CODE THẬT
================================================================================

HÌNH: mở `zk-sdk/src/sigma_proofs/percentage_with_cap.rs`, commit `c3509de5`. Highlight 7 dòng.

THOẠI:

"Đây là verifier, bản trước vá, tháng 6.

    let c = transcript.challenge_scalar(b"c");
    let c_max_proof = self.percentage_max_proof.c_max_proof;
    let c_equality = c - c_max_proof;

    transcript.append_scalar(b"z_max", &z_max);
    transcript.append_scalar(b"z_x", &z_x);
    transcript.append_scalar(b"z_delta_real", &z_delta_real);
    transcript.append_scalar(b"z_claimed", &z_claimed);
    let w = transcript.challenge_scalar(b"w");

Đọc theo thứ tự: lấy `c`. Đọc `c_max_proof` — chỉ đọc, không băm. Rồi băm bốn giá trị `z`. Rồi lấy `w`.

Bốn `z` đó chính là bốn dòng mà bản vá tháng 4 đã thêm vào — các bạn xem lại tập 2. Và đây là chỗ nối hai tập:
tháng 4, file này được thêm bốn dòng; nhưng trong proof còn một scalar thứ năm, tên là `c_max_proof`. Nó không
tên là `z`, nó không phải 'câu trả lời', nó là nửa challenge mà prover tự tính. Nên bản vá theo mẫu đi qua nó.

Mười tuần sau, nó thành một lỗ hổng riêng."

HÌNH: bảng bảy file của tập 2, dòng `percentage_with_cap.rs` được khoanh: "4/5 scalar".

THOẠI:

"Nói cách khác: tháng 4 hàm này ở trạng thái 'mọi thứ đều tự do'. Bản vá đưa nó về 'còn một thứ tự do'. Và
thứ tự do cuối cùng đó là cả một lỗ hổng."

================================================================================
[04:00-05:40]  PoC CÔNG KHAI — VÀ MỘT PHÉP CHIA
================================================================================

HÌNH: repo `randomsleep/agave`, commit `04a9559`, message "add poc".

THOẠI:

"Lần này có PoC công khai. Nó là một unit test. Và nó chạy bằng một lệnh:

    cargo test -p solana-zk-sdk --lib -- \
        sigma_proofs::percentage_with_cap::test::test_fake_proof --exact --show-output

PoC sửa hai chỗ. Chỗ thứ nhất, trong `Pedersen::new`, đặt opening bằng 0 — kèm comment: 'Without losing generality
and to make it easier to forge proof, we set the randomizer to zero'. Đây chỉ là tiện cho test, không phải phần
lỗ hổng.

Chỗ thứ hai là phần thật. Prover chọn `Y_max = H` — một hằng số, không liên quan gì. Chọn `Y_delta = Y_claimed
= H`. Đọc `c` và `w` từ transcript. Rồi giải:

    let c_max_proof = - (w * (z_x - c * Scalar::from(delta_amount))
                       + ww * (z_x - c * Scalar::from(claimed_amount)))
        * (Scalar::from(percentage_amount) - m
           + w * Scalar::from(delta_amount)
           + ww * Scalar::from(claimed_amount)).invert();

Và comment của chính tác giả, ngay trên dòng đó:

    // Forge the proof by choosing a value for c_max_proof to satisfy the verification equation
    // This is dobale because changing `c_max_proof` does not change the `w` value.

Đó là toàn bộ báo cáo lỗ hổng, viết trong hai dòng comment. Sai chính tả 'dobale' là của tác giả, tôi giữ nguyên."

HÌNH: highlight `let claimed_amount = delta_amount - 10;` và `// Use a different claimed amount here!`.

THOẠI:

"Và đây là chỗ chứng minh nó thật sự phá được cái gì. Trong test, commitment gửi cho verifier mở ra
`delta − 10`, trong khi proof nói về `delta`. Hai con số khác nhau mười đơn vị. Verifier trả về `Ok`.

Đó là một khoản phí không khớp với số tiền — và nó được chấp nhận."

================================================================================
[05:40-07:00]  PHÍ TUỲ Ý NGHĨA LÀ GÌ
================================================================================

THOẠI:

"Với proof phí bị phá, phí trở thành đầu vào do attacker đặt.

Trường hợp một: phí bằng 0. Mọi giao dịch confidential miễn phí, fee authority không thu được gì, tỷ lệ đã cấu
hình của mint không còn được thực thi với bất kỳ ai chịu bỏ công forge.

Trường hợp hai: phí bằng bất cứ thứ gì. Phí được trừ từ phần người nhận, hoặc cộng cho fee authority, tuỳ tham
số. Một khoản phí lớn hơn số tiền — điều đáng lẽ bất khả — chỉ còn bị chặn bởi các range proof xung quanh, và
những cái đó thì đã được vá đúng từ tháng 4.

Giới hạn thẳng thắn: lỗi này cần một mint confidential có cấu hình phí, cần client dựng được proof giả, và cần
một giao dịch để gửi kèm. Nó không tự đúc tiền từ không khí. Và theo postmortem, các mint đã khởi tạo
confidential transfer — PYUSD, AUSD, USDG — **chưa** bật cho người dùng cuối. Không có khai thác nào được biết."

================================================================================
[07:00-08:40]  PHẢN ỨNG: TẮT, KHÔNG PHẢI VÁ
================================================================================

HÌNH: timeline.

THOẠI:

"10/6 — báo cáo.
11/6 — Token-2022 tắt confidential transfer bằng một multisig upgrade. Đây là điểm khác căn bản so với tháng 4:
lần này họ tắt được tính năng ở tầng token program.
19/6, 06:00 UTC — ZK ElGamal Proof program bị tắt hoàn toàn ở epoch 805.
25/6 — postmortem.
26/6 — write-up kỹ thuật và PoC công khai.

Các bản được nêu tên: Agave v2.2.16, Jito v2.2.16, Firedancer v0.505.20216.

Và giờ là phần tôi muốn các bạn nhớ nhất trong cả ba tập. Tôi đã grep chính các bản đó:

    zk-sdk/src/sigma_proofs/percentage_with_cap.rs
    append_scalar(b"c_max_proof" ...)   →  v2.2.16: 0 lần,  v2.3.7: 0 lần
    append_scalar(b"z_max" ...)         →  v2.2.16: 1 lần,  v2.3.7: 1 lần

Nghĩa là bốn dòng của tháng 4 có trong bản 'đã vá'. Còn dòng của tháng 6 thì không. Code vẫn forge được, nếu nó
được chạy. Cái đã cứu là công tắc, không phải dòng code.

Đến 3.0, cả cái crate được tách ra khỏi agave — README ở `zk-sdk/` viết đúng một câu: 'This repo no longer
contains the Solana ZK-SDK'. Tôi không truy được lịch sử của repo mới từ môi trường này, nên tôi không đưa ra
commit hash cho dòng vá đó. Chỗ nào không kiểm được thì ghi là không kiểm được."

THOẠI:

"Bài học vận hành ở đây sắc hơn 'vá lén hay không vá lén'. Vá khẩn cấp thì dễ khi bạn kiểm soát binary. Nó khó
hơn nhiều khi bạn chỉ kiểm soát **việc bật**. Bật thì nhanh. Tắt, trong một cluster phi tập trung có epoch
boundary, mất chín ngày và một thông báo phối hợp."

================================================================================
[08:40-10:00]  MỐI NỐI VỚI TẬP 2, VÀ CÁI TEST LẼ RA PHẢI CÓ
================================================================================

THOẠI:

"Và đây là điều làm tôi thích kể hai tập này cạnh nhau. Tháng 4, bản vá sửa bảy file theo cùng một mẫu: thêm
`append_scalar` trước khi lấy `w`. Sáu file đủ. File thứ bảy đủ **bốn trong năm** scalar — vì cái thứ năm không
tên là `z` và nằm trong struct khác.

Bản vá đúng cho mọi thứ người viết đang nhìn. Sai cho đúng một field mà anh ta không nghĩ tới.

Cái test đúng cho lớp lỗi này rất rẻ. Với một proof hợp lệ, sửa từng scalar một, và khẳng định verify fail:

    for (name, mutated) in [
        ("c_max_proof", ...), ("z_max", ...), ("z_x", ...),
        ("z_delta", ...), ("z_claimed", ...),
    ] {
        assert!(verify(&mutated, ...).is_err(), "{name} is not bound");
    }

Trên cây tháng 4, dòng đầu tiên fail. Trên cây tháng 6, cả năm dòng đều pass. Test này không cần hiểu toán —
nó chỉ hỏi: field này có làm thay đổi hash không? Và nó bắt được cả hai lỗi, mười tuần cách nhau, với cùng một
đoạn code."

================================================================================
[10:00-10:50]  KẾT SERI
================================================================================

HÌNH: ba dòng, hiện lần lượt.

THOẠI:

"Ba tập, ba lần suýt:

Một — Direct Mapping: một con trỏ chương trình tự viết, và runtime tin nó. Near miss lớn nhất, vì tính năng chưa
bao giờ được bật.

Hai — transcript thiếu câu trả lời: bảy file, vá trong 48 giờ, không ai mất gì, nhưng bản vá chỉ đúng sáu file.

Ba — còn đúng một scalar: mười tuần sau, cùng file, và lần này cách xử lý là tắt cả chương trình ở epoch 805.

Điều chung của cả ba: không có lỗi nào nằm trong toán học. Cả ba đều nằm ở chỗ hai bên tin nhau — runtime tin
con trỏ, verifier tin transcript, bản vá tin vào mẫu. Và cả ba lần, thứ cứu mạng đều không phải là một phép màu
mật mã, mà là một quyết định vận hành: không bật, hoặc tắt đi."

HÌNH CUỐI: nguồn — `anza-xyz/agave@c3509de5` (pre-fix), `randomsleep/agave@04a9559` (PoC),
`solana.com/news/post-mortem-june-25-2025`, `blog.zksecurity.xyz/posts/solana-phantom-challenge-bug/`.

================================================================================
CHECKLIST TRƯỚC KHI QUAY
================================================================================

  - [ ] Attribution: suneal_eth / ZK Security, 10/6/2025. Không nhầm với LonelySloth (tập 2).
  - [ ] Nói rõ PoC này là PoC công khai của người tìm ra — khác tập 2 (tái dựng).
  - [ ] Câu "code 2.x không có dòng vá" phải kèm cách kiểm (grep) — không nói suông.
  - [ ] Không được nói "đã có người khai thác". Postmortem: no known exploit.
  - [ ] Giữ nguyên typo "dobale" khi trích comment, và nói rõ là của tác giả.
  - [ ] Kết seri phải nhắc lại cả ba tập, và câu chốt "không lỗi nào nằm trong toán học".
