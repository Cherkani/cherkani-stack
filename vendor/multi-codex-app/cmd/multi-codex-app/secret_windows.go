//go:build windows

package main

import (
	"bufio"
	"errors"
	"fmt"
	"os"
	"strings"
	"syscall"
	"unsafe"
)

var (
	kernel32Secret       = syscall.NewLazyDLL("kernel32.dll")
	getConsoleModeSecret = kernel32Secret.NewProc("GetConsoleMode")
	setConsoleModeSecret = kernel32Secret.NewProc("SetConsoleMode")
)

func readSecret(prompt string) (string, error) {
	handle := os.Stdin.Fd()
	var mode uint32
	result, _, _ := getConsoleModeSecret.Call(handle, uintptr(unsafe.Pointer(&mode)))
	if result == 0 {
		return "", errors.New("a PowerShell terminal is required to enter the backup password")
	}
	const enableEchoInput = 0x0004
	result, _, _ = setConsoleModeSecret.Call(handle, uintptr(mode&^enableEchoInput))
	if result == 0 {
		return "", errors.New("could not disable terminal echo for the password prompt")
	}
	defer setConsoleModeSecret.Call(handle, uintptr(mode))
	_, _ = fmt.Fprint(os.Stderr, prompt)
	value, err := bufio.NewReader(os.Stdin).ReadString('\n')
	_, _ = fmt.Fprintln(os.Stderr)
	if err != nil && len(value) == 0 {
		return "", errors.New("no password was read")
	}
	return strings.TrimSuffix(strings.TrimSuffix(value, "\n"), "\r"), nil
}
