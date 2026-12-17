#!/usr/bin/env bash
# Tek toplama turu: topla, analiz et, sayfalari uret, yayinla.
k=finans-analiz-kaynak
python3 $k/test_cikar.py && python3 $k/test_karne.py || exit 1
python3 $k/toplayici.py || exit 1
python3 $k/fiyat.py || true
python3 $k/baglam.py || true
python3 $k/analiz.py || exit 1
python3 $k/ortak.py || true
python3 $k/sayfa_uret.py || exit 1
python3 $k/bildirim.py || true
git add finans-analiz
git diff --cached --quiet && exit 0
git commit -qm "Finans analiz: veri guncellendi"
for i in 1 2 3 4 5; do
  # cakismada bu turda uretilen dosyalar gecerli sayilir
  git pull -q --rebase -X theirs && git push -q && exit 0
  git rebase --abort 2>/dev/null
  sleep $((i * 5))
done
exit 1
