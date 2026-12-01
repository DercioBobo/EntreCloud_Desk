; Custom steps for the NSIS installer (picked up automatically by electron-builder).
;
; Pre-configured installers: if the installer's file name contains an address in square
; brackets, e.g.
;     EntreCloud-Desk-Setup [erp.acme.co.mz].exe
;     EntreCloud-Desk-Setup [erp.acme.co.mz] (1).exe     <- browser-renamed copies work too
; the address is written to $INSTDIR\provision.txt. On first launch the app uses it to
; connect automatically (src/provision.js). Auto-updates use plain file names, so they
; never write this file, and the app never overrides an instance the user already set up.

!macro customInstall
  ; $R0 file name · $R1 index · $R2 current char · $R3 start after "[" · $R4 address · $R5 length
  StrCpy $R0 $EXEFILE
  StrCpy $R1 0
  StrCpy $R3 -1
  StrCpy $R4 ""
  provision_scan:
    StrCpy $R2 $R0 1 $R1
    StrCmp $R2 "" provision_found
    StrCmp $R2 "[" 0 provision_close
      IntOp $R3 $R1 + 1
      Goto provision_next
    provision_close:
    StrCmp $R2 "]" 0 provision_next
      IntCmp $R3 -1 provision_next
      IntOp $R5 $R1 - $R3
      StrCpy $R4 $R0 $R5 $R3
      Goto provision_found
    provision_next:
    IntOp $R1 $R1 + 1
    Goto provision_scan
  provision_found:
  StrCmp $R4 "" provision_end
    StrCpy $R4 $R4 200 ; keep it sane; the app validates the address anyway
    ClearErrors
    FileOpen $R6 "$INSTDIR\provision.txt" w
    IfErrors provision_end
    FileWrite $R6 $R4
    FileClose $R6
  provision_end:
!macroend

; Uninstall: remove the "Start with Windows" entry the app created (src/main.js, LOGIN_ITEM_NAME).
; Skipped during auto-updates, which also run the old uninstaller, so the setting survives updates.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "EntreCloud Desk"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "EntreCloud Desk"
  ${endIf}
!macroend
