# Diệt Quỷ: Huyết Ấn · Combat update

The live browser game remains a static, dependency-free deployment (apart from the existing vendored rendering runtime). No saves or API schemas changed. The default controller enables the new rules; `?controls=classic` retains the previous combat, including its original controls.

| Layer | Implementation |
|---|---|
| Input and presentation | `arena-main.js`: semantic actions from keyboard and touch, focus, guide, pause, HUD, simulation clock |
| Mechanics | `arena-core.js`: deterministic fixed step. Move rows declare startup/active/recovery, hitbox range/height, impact, mana, launch and cancel data. Damage and hit reactions are resolved here, never by animation callbacks. |
| Progression | Eight extended campaign maps with encounter packs and a route HUD, without changing the campaign save format; `hunt-run.js` adds a separate four-encounter run with branching boons, carry-over health/mana and one life. A run never writes campaign progress. |
| Visuals | `arena-scene.js`: approved animated character, a wider side-view camera and layered arenas, attack poses and particle/VFX presentation. |
| Audio | `arena-audio.js`: semantic cues, shared volume controls, distinct weapon/ability layers. |

## Quick playtest

Open **Luyện combo** with the new controls. (1) Hold J or tap four times. (2) Tap J, J, U, I from the floor; the blue mana bar falls when I fires. (3) W+J launches the target: K then K gives two jumps, J can chain in the air. (4) Try J, J, L and another J for dash cancel; Q or T swaps, O changes with the selected weapon. (5) Down, forward+P still spends the separate Ấn lực meter. Use **Khế ước săn quỷ** to enter the new run. Run `node --test tests/*.test.cjs` for automated checks.

This release reuses the approved original hero, the four existing weapon models and the campaign arenas. It does not claim finished frame-by-frame anime production art or new weapon models.

## Campaign playtest

Choose **Chơi ngay**. Move along the floor or cross the platforms; the campaign HUD shows the current wave, active pack and enemies left. Clear the packs before approaching the gate marker. **Luyện combo**, **Khế ước săn quỷ** and **Phím cũ** still use their original encounter rules. These layouts are wider in the actual simulation; the camera zoom is a separate presentation change.

## Anime casting pass

The existing three mana inputs have distinct original pose clips with charge, release and recovery, palm-anchored art, separate cast and release sounds, and confirmed-contact feedback. **I**: Tam hỏa, three forward pulses; **W + I**: Cột thiên hỏa, forward rising pillar; **S + I**: Hắc triều, a close swirling sphere and expanding ring. Mana costs, projectile/hit windows, campaign, training and saves are unchanged. The regular renderer and CPU fallback use the same pose and art modules; reduced motion skips decorative shake and strobing.

## Motion and world-art revision

The simulation remains authoritative. In default side-view combat, the gait derives its phase from distance traveled and uses two-bone knee placement, body counter-motion and a separate braking pose. A localized weighted update blends vertex positions/normals and recessed fabric around elbow/knee seams and the coat; rigid armor, face, weapons, the GLB source and collision rules are unmodified. The eight zones now have separate world-anchored silhouettes, layered haze and restyled platform edges at the original collision height. **Xem hoạt ảnh** runs the same short sequence with optional VFX, speed and previous-motion comparison, from a fixed review camera. No score, saved campaign or settings are written from that review page.

## Iterative motion and spell readability

Player input, collisions and spell damage retain their simulation timings. The visible rig interpolates facing across reversals, gives air dash a kick/lean, holds cloth and head follow-through, and uses a wider, lower Tam Hỏa stance. The brightest bolt core starts past the palm and older nearby trails dim when the next move starts. U/O/P effects reuse real cast/strike packets and distinct silhouettes per equipped weapon. The software renderer can drop its drawing resolution after repeated heavy frames without lowering simulation frequency. The review toggle now compares this pass with the previous rig-and-gait baseline (same replay inputs).

## Bộ chiêu riêng và nối chưởng
Ở phím mới, **U** là kỹ năng không tốn mana, **I** là chưởng dùng mana,
**O** là phối chiêu có hồi chiêu theo từng biến thể. Thêm **W** hoặc **S**
để đổi thành đòn trên hoặc dưới. Kiếm, súng, xích và găng mỗi loại có 9
đòn riêng (36 đòn); đánh thường, lệnh chuyển hướng và tuyệt kỹ vẫn giữ.

- **Kiếm:** J → U → I → O → I, hai loạt Tam Hỏa xen kẽ Kiếm ảnh.
- **Súng:** S+U → I → O → W+I → U, nối đạn nảy, xuyên và liên thanh.
- **Xích:** U → I → S+I → S+O → W+I, móc áp sát rồi giữ địch ở tầm xích.
- **Găng:** U → O → I → S+I → I, hai Xung chưởng qua sóng Địa mạch.

Thử trong **Luyện combo**, bấm cách nhau khoảng một phần tư giây. Đòn
được đệm nếu đến sớm; không cần hất mục tiêu lên. Trong chiến dịch vẫn
cần đủ mana và chờ hồi biến thể O. **Xưởng chuyển động** cho chọn mỗi
vũ khí, kéo tới một khung, so với hoạt ảnh cũ, và bật/tắt hiệu ứng.

## Hiệu ứng có chiều sâu
Chưởng và các mảnh va chạm của bộ chiêu mới dùng hình khối XYZ cùng lớp
che khuất với nhân vật. Đường đạn, hitbox, góc nhìn đi cảnh và nhịp combo
giữ nguyên. Trong **Xưởng chuyển động**, bật **Hiệu ứng** rồi bật/tắt
**Khối 3D** để so với hiệu ứng cũ ở cùng một mốc thời gian.
