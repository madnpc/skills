#!/bin/sh
# planning-with-files: lock the current task_plan.md content with a SHA-256 attestation.
#
# Use after you finalise (or intentionally edit) a plan. The hooks then refuse
# to inject plan content into the model context if the file diverges from the
# attested hash, surfacing a "[PLAN TAMPERED]" warning instead.
#
# Resolution:
#   1. $PLAN_ID env var → ./docs/.planning/$PLAN_ID/
#   2. ./docs/.planning/.active_plan
#   3. Newest ./docs/.planning/<dir>/ by mtime
#   4. Legacy ./task_plan.md at project root
#
# Usage:
#   sh scripts/attest-plan.sh         # attest the active plan
#   sh scripts/attest-plan.sh --show  # print the stored hash
#   sh scripts/attest-plan.sh --clear # remove the attestation (re-open the plan)

set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
RESOLVER="${SCRIPT_DIR}/resolve-plan-dir.sh"

resolve_plan_file() {
    plan_dir=""
    if [ -f "${RESOLVER}" ]; then
        plan_dir="$(sh "${RESOLVER}" 2>/dev/null)"
    fi
    if [ -n "${plan_dir}" ] && [ -f "${plan_dir}/task_plan.md" ]; then
        printf "%s\n" "${plan_dir}/task_plan.md"
        return 0
    fi
    if [ -f "./task_plan.md" ]; then
        printf "%s\n" "./task_plan.md"
        return 0
    fi
    return 1
}

attestation_path_for() {
    plan_file="$1"
    plan_dir="$(dirname "${plan_file}")"
    if [ "${plan_dir}" = "." ]; then
        # Legacy mode: store at project root.
        printf "%s\n" "./.plan-attestation"
    else
        printf "%s\n" "${plan_dir}/.attestation"
    fi
}

compute_hash() {
    target="$1"
    if command -v sha256sum >/dev/null 2>&1; then
        sha256sum "${target}" | awk '{print $1}'
    elif command -v shasum >/dev/null 2>&1; then
        shasum -a 256 "${target}" | awk '{print $1}'
    else
        printf "ERROR: no sha256 utility available\n" >&2
        return 1
    fi
}

mode="attest"
case "${1:-}" in
    --show)  mode="show"  ;;
    --clear) mode="clear" ;;
    "")      mode="attest" ;;
    *)
        printf "Usage: %s [--show|--clear]\n" "$0" >&2
        exit 2
        ;;
esac

plan_file="$(resolve_plan_file)" || {
    printf "[plan-attest] No task_plan.md found. Create a plan first.\n" >&2
    exit 1
}

attestation_file="$(attestation_path_for "${plan_file}")"

case "${mode}" in
    show)
        if [ -f "${attestation_file}" ]; then
            printf "Plan: %s\n" "${plan_file}"
            printf "Attestation: %s\n" "${attestation_file}"
            printf "SHA-256: %s\n" "$(cat "${attestation_file}")"
            # Nonce (security A1.4): if init-session generated a per-plan nonce
            # next to the attestation, surface it. Informational only here; the
            # hooks consume it to build collision-proof BEGIN/END delimiters.
            nonce_file="$(dirname "${attestation_file}")/.nonce"
            if [ -f "${nonce_file}" ]; then
                printf "Nonce: %s\n" "$(tr -d '\r\n[:space:]' < "${nonce_file}" 2>/dev/null)"
            fi
        else
            printf "[plan-attest] No attestation set for %s.\n" "${plan_file}"
            exit 1
        fi
        ;;
    clear)
        # A dangling link, directory or device is not an absent marker. A
        # shared inode is also invalid for the readers that enforce the lock.
        if [ -L "${attestation_file}" ] || [ -e "${attestation_file}" ]; then
            links=""
            if [ ! -L "${attestation_file}" ] && [ -f "${attestation_file}" ]; then
                links="$(stat -c %h "${attestation_file}" 2>/dev/null)" ||
                    links="$(stat -f %l "${attestation_file}" 2>/dev/null)" || links=""
            fi
            if [ "${links}" != 1 ]; then
                printf '[plan-attest] Unsafe attestation marker; nothing was cleared.\n' >&2
                exit 1
            fi
            rm -f -- "${attestation_file}" || exit 1
            if [ -L "${attestation_file}" ] || [ -e "${attestation_file}" ]; then
                printf '[plan-attest] Attestation still present after clear.\n' >&2
                exit 1
            fi
            printf "[plan-attest] Cleared attestation for %s.\n" "${plan_file}"
        else
            printf "[plan-attest] No attestation to clear.\n"
        fi
        ;;
    attest)
        # Refuse linked or non-regular destinations before writing a digest.
        if [ -L "${attestation_file}" ] || { [ -e "${attestation_file}" ] && [ ! -f "${attestation_file}" ]; }; then
            printf '[plan-attest] Unsafe attestation destination.\n' >&2
            exit 1
        fi
        hash_val="$(compute_hash "${plan_file}")" || exit 1

        # Atomic replacement keeps concurrent readers from seeing partial
        # digests without opening a predictable project-supplied lock path.
        #
        # Note: legacy single-file mode is inherently racey across concurrent
        # sessions because both can edit task_plan.md without coordination. The
        # canonical parallel-session pattern is slug-mode under
        # docs/.planning/<slug>/, where each session pins PLAN_ID and gets its own
        # .attestation file. We surface a hint when concurrent activity is
        # detected.
        if [ -f "${attestation_file}" ]; then
            mtime_now="$(date +%s 2>/dev/null || echo 0)"
            mtime_prev="$(stat -c '%Y' "${attestation_file}" 2>/dev/null \
                || stat -f '%m' "${attestation_file}" 2>/dev/null \
                || echo 0)"
            age=$((mtime_now - mtime_prev))
            if [ "${age}" -ge 0 ] && [ "${age}" -lt 30 ] 2>/dev/null; then
                # If we're in legacy mode (root .plan-attestation) and another
                # session just wrote, warn. Slug-mode files in docs/.planning/<slug>/
                # are per-session by construction; no need to warn there.
                case "${attestation_file}" in
                    *./.plan-attestation|*/.plan-attestation)
                        case "${attestation_file}" in
                            *./docs/.planning/*) : ;;  # slug-mode, ignore
                            *)
                                printf "[plan-attest] Note: %s was modified %ss ago by another process.\n" \
                                    "${attestation_file}" "${age}" >&2
                                printf "[plan-attest] For parallel sessions, prefer slug-mode (init-session.sh <name>) so each session gets its own .attestation file.\n" >&2
                                ;;
                        esac
                        ;;
                esac
            fi
        fi

        # Stage in a private same-directory workspace, then atomically replace.
        # Do not open predictable .tmp, .fb, or lock paths supplied by the project.
        staging="$(umask 077; mktemp -d "${attestation_file}.stage.XXXXXXXX")" || {
            printf '[plan-attest] Failed to create private staging directory.\n' >&2
            exit 1
        }
        cleanup_attestation() {
            rm -f -- "${staging}/digest"
            rmdir -- "${staging}" 2>/dev/null
        }
        trap cleanup_attestation EXIT
        trap 'exit 1' HUP INT TERM
        tmp_file="${staging}/digest"
        if ! (umask 077; set -C; printf "%s\n" "${hash_val}" > "${tmp_file}"); then
            printf '[plan-attest] Failed to stage attestation.\n' >&2
            exit 1
        fi
        if [ -L "${attestation_file}" ] || { [ -e "${attestation_file}" ] && [ ! -f "${attestation_file}" ]; }; then
            printf '[plan-attest] Unsafe attestation destination.\n' >&2
            exit 1
        fi
        if ! mv -f -- "${tmp_file}" "${attestation_file}"; then
            printf '[plan-attest] Failed to replace attestation.\n' >&2
            exit 1
        fi

        # Fail closed if the intended digest did not land.
        stored_hash="$(tr -d '\r\n[:space:]' < "${attestation_file}" 2>/dev/null)"
        if [ "${stored_hash}" != "${hash_val}" ]; then
            printf "[plan-attest] Attestation write verification FAILED for %s\n" "${attestation_file}" >&2
            printf "[plan-attest] Expected %s, found %s. The plan is NOT attested.\n" "${hash_val}" "${stored_hash}" >&2
            exit 1
        fi

        short_hash="$(printf "%s" "${hash_val}" | cut -c1-12)"
        printf "[plan-attest] Locked %s\n" "${plan_file}"
        printf "[plan-attest] SHA-256: %s... (stored in %s)\n" "${short_hash}" "${attestation_file}"
        printf "[plan-attest] Hooks will block injection if the file is modified without re-running this command.\n"
        ;;
esac

exit 0
