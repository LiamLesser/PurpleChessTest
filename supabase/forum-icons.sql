begin;

alter table public.forum_boards
    drop constraint if exists forum_boards_icon_check;

alter table public.forum_boards
    add constraint forum_boards_icon_check check (icon in (
        'forum', 'campaign', 'event_available', 'lightbulb', 'movie', 'live_help',
        'support_agent', 'contact_support', 'bug_report', 'warning', 'code', 'terminal',
        'developer_board', 'data_object', 'integration_instructions', 'security',
        'task_alt', 'rate_review', 'sports_esports', 'build', 'construction', 'gavel',
        'star', 'emoji_events', 'rocket_launch', 'account_tree', 'chat', 'help'
    ));

commit;
