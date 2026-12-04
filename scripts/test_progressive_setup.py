"""Storage permission and optional background must remain independent."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from copy import deepcopy
from profile_store import update_profile, read_profile, status, require_ready, SKILL_ROOT
from prepare_report import prepare


class ProgressiveSetupTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root / 'D-2030-05-17.md'
        self.source.write_text('# 虚构测试\n\n材料已有日期，年龄与学籍未知。', encoding='utf-8')
        self.archive = self.root / 'family'

    def test_explicit_storage_without_background_or_guide_reading_can_render(self):
        saved = update_profile(self.archive, {'children': [{'id': 'a'}],
            'onboarding': {'storage_consent': True}}, confirmed=True)
        result = status(saved)
        self.assertTrue(result['storage_ready'])
        self.assertFalse(result['background_complete'])
        self.assertIn('age', result['unanswered'])
        self.assertFalse(result['acknowledged'])
        output = prepare(self.source, archive=self.archive)
        self.assertEqual(output.parent, self.archive / 'children/a/reports')
        self.assertTrue(output.exists())
        self.assertEqual(read_profile(self.archive), saved)
        self.assertNotIn('decisions', saved['onboarding'])

    def test_reading_or_acknowledging_does_not_authorize_storage(self):
        saved = update_profile(self.archive, {'children': [{'id': 'a'}],
            'onboarding': {'acknowledged': True,
                'guides': {'delivered_version': 'G-v1', 'read': True}}}, confirmed=True)
        self.assertFalse(status(saved)['ready'])
        with self.assertRaises(ValueError):
            prepare(self.source, archive=self.archive)
        self.assertFalse(list(self.archive.rglob('*.html')))

    def test_temporary_cli_needs_no_onboarding_or_archive(self):
        result = subprocess.run([sys.executable, '-X', 'utf8', str(SKILL_ROOT / 'scripts/prepare_report.py'),
                                 str(self.source), '--temporary'], capture_output=True, encoding='utf-8')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertTrue(self.source.with_suffix('.html').exists())
        self.assertFalse(list(self.root.rglob('FAMILY-profile.json')))
        self.assertFalse(list(self.root.rglob('STATE-latest.json')))
        with self.assertRaises(ValueError):
            prepare(self.source, temporary=True, archive=self.archive)

    def test_multiple_children_still_require_explicit_selection(self):
        saved = update_profile(self.archive, {'children': [{'id': 'a'}, {'id': 'b'}],
            'onboarding': {'storage_consent': True}}, confirmed=True)
        self.assertFalse(status(saved)['ready'])
        with self.assertRaises(ValueError):
            prepare(self.source, archive=self.archive)
        output = prepare(self.source, archive=self.archive, child_id='b')
        self.assertEqual(output.parent, self.archive / 'children/b/reports')
        self.assertFalse((self.archive / 'children/a').exists())

    def test_revoke_storage_blocks_cached_html_and_preserves_old_file(self):
        update_profile(self.archive, {'children': [{'id': 'a'}],
            'onboarding': {'storage_consent': True}}, confirmed=True)
        output = prepare(self.source, archive=self.archive)
        original = output.read_bytes()
        saved = update_profile(self.archive, {'onboarding': {'storage_consent': False}}, confirmed=True)
        self.assertFalse(status(saved)['ready'])
        with self.assertRaises(ValueError):
            prepare(self.source, archive=self.archive)
        self.assertEqual(output.read_bytes(), original)

    def test_legacy_consent_survives_real_update_and_explicit_refusal_wins(self):
        self.archive.mkdir()
        legacy = {'profile_version': '2.0', 'family_id': 'legacy-test', 'revision': 3,
                  'children': [{'id': 'a'}], 'onboarding': {'acknowledged': True}}
        profile_path = self.archive / 'FAMILY-profile.json'
        profile_path.write_text(json.dumps(legacy), encoding='utf-8')
        before = profile_path.read_bytes()
        require_ready(self.archive)
        self.assertEqual(profile_path.read_bytes(), before)
        saved = update_profile(self.archive, {'children': [{'id': 'a', 'alias': '示例'}]}, True)
        self.assertEqual(saved['profile_version'], '2.1')
        self.assertTrue(saved['onboarding']['storage_consent'])
        saved = update_profile(self.archive, {'onboarding': {'storage_consent': False}}, True)
        self.assertFalse(status(saved)['ready'])
        legacy['onboarding']['storage_consent'] = False
        self.assertFalse(status(legacy)['ready'])

    def test_invalid_consent_rejected_without_overwriting_profile(self):
        update_profile(self.archive, {'children': [{'id': 'a'}]}, True)
        before = (self.archive / 'FAMILY-profile.json').read_bytes()
        for invalid in ('yes', 1, [], {}):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                update_profile(self.archive, {'onboarding': {'storage_consent': invalid}}, True)
            self.assertEqual((self.archive / 'FAMILY-profile.json').read_bytes(), before)


if __name__ == '__main__':
    unittest.main()
