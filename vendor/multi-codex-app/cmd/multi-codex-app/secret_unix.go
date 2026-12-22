//go:build darwin || linux

package main

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strings"
)

func readSecret(prompt string) (string, error) {
	tty, err := os.OpenFile("/dev/tty", os.O_RDWR, 0)
	if err != nil {
		return "", errors.New("a terminal is required to enter the backup password")
	}
	defer tty.Close()
	stateCmd := exec.Command("stty", "-g")
	stateCmd.Stdin = tty
	stateCmd.Stderr = io.Discard
	state, err := stateCmd.Output()
	if err != nil {
		return "", errors.New("could not read terminal settings for a hidden password prompt")
	}
	setEcho := func(value string) error {
		cmd := exec.Command("stty", value)
		cmd.Stdin, cmd.Stdout, cmd.Stderr = tty, io.Discard, io.Discard
		return cmd.Run()
	}
	if err = setEcho("-echo"); err != nil {
		return "", errors.New("could not disable terminal echo for the password prompt")
	}
	defer func() { _ = setEcho(strings.TrimSpace(string(state))) }()
	_, _ = fmt.Fprint(tty, prompt)
	value, readErr := bufio.NewReader(tty).ReadString('\n')
	_, _ = fmt.Fprintln(tty)
	if readErr != nil && len(value) == 0 {
		return "", errors.New("no password was read")
	}
	return strings.TrimSuffix(strings.TrimSuffix(value, "\n"), "\r"), nil
}
