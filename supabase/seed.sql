-- Content carried over from the previous HTML site.
insert into public.issues (volume, number, term, year, published) values (2, 1, 'Fall', 2025, true);

insert into public.articles (issue_id, slug, title, authors, sort, published)
select i.id, a.slug, a.title, array[a.author], a.sort, true
from public.issues i, (values
  ('congress-constitutional-authority-supreme-court-ethics', 'Congress’s Constitutional Authority to Regulate Supreme Court Ethics Without Compromising Independence', 'Nathan Alex', 1),
  ('border-zone-two-tiered-bill-of-rights', 'How the Border Zone Creates a Two-Tiered Bill of Rights', 'Spencer Robinson', 2),
  ('cost-of-creation-germline-editing', 'The Cost of Creation: Governing Germline Editing Technology', 'Vy Lan Chin', 3),
  ('bartz-v-anthropic-fair-use-ai', 'Bartz v. Anthropic: Fair Use in the Development of AI Systems', 'Jasper Chambreau', 4)
) as a (slug, title, author, sort)
where i.volume = 2 and i.number = 1;

insert into public.posts (slug, title, authors, editor, published) values
  ('post-colonial-constitutionalism-african-nations', 'A Free and Independent Africa: Analyzing Post-Colonial Constitutionalism in African Nations', '{Sean Smith}', 'Leo Cavinder', true),
  ('climate-change-litigation-global-environmental-systems', 'Defending Mother Nature: Climate Change Litigation and Its Impact on Global Environmental Systems', '{Sean Smith}', 'Valeria Colmenarez', true);

insert into public.masthead_sections (title, empty_note, sort) values
  ('Executive board', '', 1),
  ('Associate editors', 'To be announced.', 2),
  ('Staff writers', 'To be announced.', 3),
  ('Faculty advisor', '', 4),
  ('Past presidents', '', 5);

insert into public.masthead_members (section_id, name, role, note, sort)
select s.id, m.name, m.role, m.note, m.sort
from (values
  ('Executive board', 'Hyunwook (Dennis) Lee', 'President', 'Law & Public Policy, ’27', 1),
  ('Executive board', 'Katrina Catalan', 'President', 'International Law, ’27', 2),
  ('Executive board', 'Anna Povinelli', 'Vice President', 'Law & Public Policy, ’28', 3),
  ('Executive board', 'Alex Emmanoilidis', 'Vice President', 'Finance and LEAD, ’27', 4),
  ('Executive board', 'Valeria Colmenarez', 'Senior Editor', 'Economic Consulting and Finance, ’27', 5),
  ('Executive board', 'Sohan Patel', 'Membership & Recruitment', 'Finance and Accounting, ’27', 6),
  ('Executive board', 'Vy Lan Chin', 'Marketing', 'Law & Public Policy, ’28', 7),
  ('Faculty advisor', 'Professor Tara Ali', '', 'O’Neill School of Public and Environmental Affairs', 1)
) as m (section, name, role, note, sort)
join public.masthead_sections s on s.title = m.section;

insert into public.site_settings (masthead_volume, recruitment_term, recruitment_open, recruitment_steps, member_terms, citation_name)
values ('Volume III', 'Fall 2026', false,
  '[{"title":"Call-out meeting","when":"September 10, 2026, 6:00 PM","detail":"Psychology, PY 100"},
    {"title":"Applications open","when":"September 10, 2026","detail":"After the call-out meeting"},
    {"title":"Applications close","when":"September 20, 2026, 11:59 PM","detail":""},
    {"title":"First membership meeting","when":"September 24, 2026, 6:00 PM","detail":""}]',
  '[{"label":"Time","value":"About 3 to 5 hours a week during production, less between issues."},
    {"label":"Eligibility","value":"Any enrolled IU Bloomington undergraduate in good academic standing, in any major or year."},
    {"label":"Term","value":"One academic year, renewable."},
    {"label":"Dues","value":"$10 per semester."}]',
  'Ind. U. Undergraduate L.J.');

-- The first admin. Sign in with this Google account, then add the others on the Admins page.
insert into public.admins (email, name) values ('undergradlawjournaliu@gmail.com', 'Journal account');
