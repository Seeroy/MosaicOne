# Links between records

The owner can link any two records, such as a note and a task, a note and a file of the library (`core/artifact`) or
a task and a project (`core/project`) or a calendar event (`core/event`). A file joins a project with `projects_add`, not with a link.
A link has no direction and no kind: each of the two shows the other in the "Linked" block of its card, where "Link
with..." searches every linkable module and a cross removes a link, with "Undo". Removing a link keeps both records. A
record that was deleted stays in the block as "Deleted" until the link is removed; a record of a disabled module shows
as unavailable and returns with the module. Removing a module together with its data removes the links of its records.

`links_list` shows what is linked to a record, `links_add` and `links_remove` change it and can be undone. A record is
`{ type, id }`: the type is one of those the tool lists, the id comes from the module's tools or `search`. Jobs only
read links. Linking works without AI.
