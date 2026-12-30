module.exports = {
  async up(db) {
    await db.collection("avo-insight-settings").updateMany({}, [
      {
        $set: {
          "insights.seasonal": {
            $mergeObjects: [
              { leadDays: 21, disabledOccasions: [], regionalOccasions: [] },
              {
                leadDays: { $ifNull: ["$leadDays", 21] },
                disabledOccasions: { $ifNull: ["$disabledOccasions", []] },
                regionalOccasions: { $ifNull: ["$regionalOccasions", []] },
              },
              { $ifNull: ["$insights.seasonal", {}] },
            ],
          },
        },
      },
      { $unset: ["leadDays", "disabledOccasions", "regionalOccasions"] },
    ]);
  },

  async down(db) {
    await db.collection("avo-insight-settings").updateMany({}, [
      {
        $set: {
          leadDays: "$insights.seasonal.leadDays",
          disabledOccasions: "$insights.seasonal.disabledOccasions",
          regionalOccasions: "$insights.seasonal.regionalOccasions",
        },
      },
      {
        $unset: [
          "insights.seasonal.leadDays",
          "insights.seasonal.disabledOccasions",
          "insights.seasonal.regionalOccasions",
        ],
      },
    ]);
  },
};
