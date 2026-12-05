# =============================================================
#  GoRide · Centrar la ventana del emulador Android en pantalla
#  Uso:  powershell -ExecutionPolicy Bypass -File centrar-emulador.ps1 [segundos-de-espera-maxima]
#  Espera (polling de 3 s) a que aparezca la ventana
#  "Android Emulator ..." y la ubica centrada, reduciendola
#  solo si alguna dimensión excede la pantalla.
# =============================================================
$waitMax = 180
if ($args.Count -ge 1) { try { $waitMax = [int]$args[0] } catch {} }

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Collections.Generic;
public static class WinEm {
  public struct RECT { public int Left, Top, Right, Bottom; }
  private delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowTextW(IntPtr hWnd, StringBuilder sb, int count);
  [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
  [DllImport("user32.dll")] private static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);
  public static List<IntPtr> Find(string contains) {
    var list = new List<IntPtr>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      var sb = new StringBuilder(512);
      GetWindowTextW(h, sb, 512);
      if (sb.ToString().IndexOf(contains, StringComparison.OrdinalIgnoreCase) >= 0) list.Add(h);
      return true;
    }, IntPtr.Zero);
    return list;
  }
  public static RECT RectOf(IntPtr h) { RECT r; GetWindowRect(h, out r); return r; }
  public static bool Move(IntPtr h, int x, int y, int w, int ht) { return MoveWindow(h, x, y, w, ht, true); }
}
'@ -Language CSharp
Add-Type -AssemblyName System.Windows.Forms

$deadline = (Get-Date).AddSeconds($waitMax)
$centered = $false
while ((Get-Date) -lt $deadline) {
  $cands = @()
  foreach ($pattern in @('Android Emulator', 'GoRide_API_34')) { $cands += [WinEm]::Find($pattern) }
  $cands = $cands | Sort-Object -Unique
  if ($cands -and $cands.Count -gt 0) {
    $wa = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
    foreach ($h in $cands) {
      $r = [WinEm]::RectOf($h)
      $w = $r.Right - $r.Left; $ht = $r.Bottom - $r.Top
      if ($w -le 0 -or $ht -le 0) { continue }
      $maxW = $wa.Width - 40; $maxH = $wa.Height - 20
      $scale = [Math]::Min(1.0, [Math]::Min($maxW / [double]$w, $maxH / [double]$ht))
      $nw = [int]($w * $scale); $nh = [int]($ht * $scale)
      $x = $wa.X + [int](($wa.Width - $nw) / 2)
      $y = $wa.Y + [int](($wa.Height - $nh) / 2)
      [WinEm]::Move($h, $x, $y, $nw, $nh) | Out-Null
      Write-Output ("Centrada: L{0} T{1} size={2}x{3} (ventana 0x{4:X})" -f $x, $y, $nw, $nh, $h)
    }
    $centered = $true
    break
  }
  Start-Sleep -Seconds 3
}
if (-not $centered) { Write-Output 'No aparecio la ventana del emulador a tiempo.' }
