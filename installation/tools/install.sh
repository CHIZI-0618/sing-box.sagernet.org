#!/bin/sh

download_beta=false
download_version=""

while [ $# -gt 0 ]; do
  case "$1" in
    --beta)
      download_beta=true
      shift
      ;;
    --version)
      shift
      if [ $# -eq 0 ]; then
        echo "Missing argument for --version"
        echo "Usage: $0 [--beta] [--version <version>]"
        exit 1
      fi
      download_version="$1"
      shift
      ;;
    *)
      echo "Unknown argument: $1"
      echo "Usage: $0 [--beta] [--version <version>]"
      exit 1
      ;;
  esac
done

if command -v pacman >/dev/null 2>&1; then
  os="linux"
  arch=$(uname -m)
  if [ "$arch" = "armv7l" ]; then
    arch="armv7h"
  fi
  package_suffix=".pkg.tar.zst"
  package_install="pacman -U --noconfirm --ask 4"
elif command -v dpkg >/dev/null 2>&1; then
  os="linux"
  arch=$(dpkg --print-architecture)
  package_suffix=".deb"
  package_install="dpkg -i"
elif command -v dnf >/dev/null 2>&1; then
  os="linux"
  arch=$(uname -m)
  package_suffix=".rpm"
  package_install="dnf install -y --allowerasing"
elif command -v rpm >/dev/null 2>&1; then
  os="linux"
  arch=$(uname -m)
  package_suffix=".rpm"
  package_install="rpm -U"
elif command -v apk >/dev/null 2>&1 && [ -f /etc/os-release ] && grep -q OPENWRT_ARCH /etc/os-release; then
  os="openwrt"
  . /etc/os-release
  arch="$OPENWRT_ARCH"
  package_suffix=".apk"
  package_install="apk add --allow-untrusted"
elif command -v apk >/dev/null 2>&1; then
  os="linux"
  arch=$(apk --print-arch)
  package_suffix=".apk"
  package_install="apk add --allow-untrusted"
elif command -v opkg >/dev/null 2>&1; then
  os="openwrt"
  . /etc/os-release
  arch="$OPENWRT_ARCH"
  package_suffix=".ipk"
  package_install="opkg update && opkg install"
else
  echo "Missing supported package manager."
  exit 1
fi

if [ -z "$download_version" ]; then
  if [ "$download_beta" = "true" ]; then
    release_track="testing"
  else
    release_track="stable"
  fi
  latest_release=$(curl -fsSL "https://packages.sagernet.org/releases/${release_track}.json")
  curl_exit_status=$?
  if [ $curl_exit_status -ne 0 ]; then
    exit $curl_exit_status
  fi
  download_version=$(printf '%s\n' "$latest_release" | grep '"tag_name"' | head -n 1 | awk -F: '{print $2}' | sed 's/[", v]//g')
fi

package_name="sing-box_${download_version}_${os}_${arch}${package_suffix}"
package_url="https://github.com/SagerNet/sing-box/releases/download/v${download_version}/${package_name}"

echo "Downloading $package_url"
curl --fail -Lo "$package_name" "$package_url"

curl_exit_status=$?
if [ $curl_exit_status -ne 0 ]; then
  exit $curl_exit_status
fi

if command -v sudo >/dev/null 2>&1; then
  package_install="sudo $package_install"
fi

echo "$package_install $package_name"
sh -c "$package_install \"$package_name\""
rm -f "$package_name"
